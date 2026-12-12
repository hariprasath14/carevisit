import { doorPaletteFor, doorPalettes, type AppLanguage } from '@carevisit/shared';
import { hashPassword } from '../auth/password';
import type { Db } from '../db';
import type { Prisma } from '../generated/prisma/client';
import { measureFence, type Position } from '../visits/fence';
import { visitStatus } from '../visits/status';
import { careTasks, caregivers, clients, coordinators, demoAgencyName } from './people';
import { addPastVisits } from './past';
import { visits } from './visits';

const MINUTE = 60_000;
const QUARTER_HOUR = 15 * MINUTE;
const DAY = 24 * 60 * MINUTE;
const METRES_PER_DEGREE = 111_320;

export interface DemoOptions {
  now: Date;
  home: Position;
  timeZone: string;
  password: string;
  /** Also adds finished visits on this many days before today, so the reports have something. */
  pastDays?: number;
}

const demoId = (group: number, n: number) =>
  `${String(group).padStart(8, '0')}-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;

/** Finds a fixed ID that gives client number `index` the same door as in the mockups. */
export function demoClientId(index: number): string {
  const wanted = doorPalettes[index % doorPalettes.length];
  for (let n = index * 1000; ; n++) {
    const id = demoId(2, n);
    if (doorPaletteFor(id) === wanted) return id;
  }
}

function move(from: Position, northM: number, eastM: number): Position {
  return {
    lat: from.lat + northM / METRES_PER_DEGREE,
    lng: from.lng + eastM / (METRES_PER_DEGREE * Math.cos((from.lat * Math.PI) / 180)),
  };
}

const emailFor = (name: string) => `${name.toLowerCase().replace(' ', '.')}@example.com`;

const appLanguageFor = (spoken: string): AppLanguage =>
  spoken === 'ta-IN' ? 'ta' : spoken === 'hi-IN' ? 'hi' : 'en';

/** Removes everything. The audit log refuses DELETE, so this empties the tables instead. */
async function clearAll(tx: Prisma.TransactionClient): Promise<void> {
  await tx.$executeRaw`
    TRUNCATE agencies, users, clients, caregivers, visits, visit_events, visit_tasks,
             exceptions, care_notes, concerns, audit_log`;
}

/** Fills the database with one made-up agency. With `reset`, removes what was there first. */
export async function seedDemo(db: Db, options: DemoOptions, reset = false): Promise<void> {
  const { now, home, timeZone } = options;
  const passwordHash = await hashPassword(options.password);
  const base = Math.ceil(now.getTime() / QUARTER_HOUR) * QUARTER_HOUR;
  const at = (minutes: number) => new Date(base + minutes * MINUTE);

  const agencyId = demoId(1, 1);
  const homes = clients.map((client) => move(home, client.north, client.east));
  const clientIds = clients.map((_, i) => demoClientId(i));
  const caregiverIds = caregivers.map((_, i) => demoId(3, i + 1));
  const userIds = caregivers.map((_, i) => demoId(4, i + 1));

  const pick = <T>(list: readonly T[], index: number): T => {
    const value = list[index];
    if (value === undefined) throw new Error(`Demo data has no entry ${index}`);
    return value;
  };

  await db.$transaction(
    async (tx) => {
      if (reset) await clearAll(tx);

      await tx.agency.create({ data: { id: agencyId, name: demoAgencyName, timeZone } });

      await tx.client.createMany({
        data: clients.map((client, i) => ({
          id: pick(clientIds, i),
          agencyId,
          name: client.name,
          address: client.address,
          ...pick(homes, i),
          serviceTypes: [client.service],
          careTasks,
          goodToKnow: client.goodToKnow ?? null,
          photo: client.photo ?? null,
        })),
      });

      await tx.caregiver.createMany({
        data: caregivers.map((caregiver, i) => ({
          id: pick(caregiverIds, i),
          agencyId,
          name: caregiver.name,
          phone: `(555) 010-01${40 + i}`,
          preferredLanguage: caregiver.language,
          photo: caregiver.photo ?? null,
        })),
      });

      await tx.user.createMany({
        data: [
          ...caregivers.map((caregiver, i) => ({
            id: pick(userIds, i),
            agencyId,
            email: emailFor(caregiver.name),
            name: caregiver.name,
            passwordHash,
            role: 'caregiver' as const,
            caregiverId: pick(caregiverIds, i),
            appLanguage: appLanguageFor(caregiver.language),
          })),
          ...coordinators.map((name, i) => ({
            id: demoId(5, i + 1),
            agencyId,
            email: emailFor(name),
            name,
            passwordHash,
            role: 'coordinator' as const,
          })),
        ],
      });

      for (const [i, visit] of visits.entries()) {
        const caregiver = pick(caregivers, visit.caregiver);
        const clientId = pick(clientIds, visit.client);
        const visitId = demoId(6, i + 1);
        const checkedInAt = visit.in === undefined ? null : at(visit.in);
        const checkedOutAt = visit.out === undefined ? null : at(visit.out);
        const plan = {
          agencyId,
          clientId,
          caregiverId: pick(caregiverIds, visit.caregiver),
          serviceType: pick(clients, visit.client).service,
        };
        const times = {
          scheduledStart: at(visit.start),
          scheduledEnd: at(visit.end),
          checkedInAt,
          checkedOutAt,
        };
        const status = visitStatus({ ...times, hasOpenException: Boolean(visit.problem) }, now);

        await tx.visit.create({ data: { id: visitId, ...plan, ...times, status } });

        // Tomorrow has the same plan, with nothing started yet.
        const tomorrowId = demoId(7, i + 1);
        await tx.visit.create({
          data: {
            id: tomorrowId,
            ...plan,
            scheduledStart: new Date(times.scheduledStart.getTime() + DAY),
            scheduledEnd: new Date(times.scheduledEnd.getTime() + DAY),
          },
        });

        await tx.visitTask.createMany({
          data: [visitId, tomorrowId].flatMap((id) =>
            careTasks.map((task, position) => {
              const done = id === visitId && checkedInAt !== null && position < (visit.tasks ?? 0);
              return {
                agencyId,
                visitId: id,
                taskKey: task.key,
                label: task.label,
                position,
                done,
                doneAt: done ? new Date(checkedInAt.getTime() + (position + 1) * 5 * MINUTE) : null,
              };
            }),
          ),
        });

        const position = move(pick(homes, visit.client), visit.metres ?? 0, 0);
        const reason = {
          reasonCode: visit.problem?.reason ?? null,
          reasonComment: visit.problem?.comment ?? null,
        };
        for (const event of [
          { type: 'check_in' as const, time: checkedInAt, ...reason },
          {
            type: 'check_out' as const,
            time: checkedOutAt,
            // A late check-in does not need a reason again when leaving.
            ...(visit.problem?.type === 'outside_fence' ? reason : {}),
          },
        ]) {
          const { time, ...details } = event;
          if (!time) continue;
          const fence = await measureFence(tx, agencyId, clientId, position);
          await tx.visitEvent.create({
            data: {
              agencyId,
              visitId,
              ...details,
              ...position,
              accuracyM: 8 + (i % 5) * 3,
              ...fence,
              deviceTime: time,
              serverTime: time,
            },
          });
        }

        if (visit.problem) {
          const found =
            visit.problem.type === 'missing_check_out' ? at(visit.end + 30) : (checkedInAt ?? now);
          await tx.visitException.create({
            data: { agencyId, visitId, type: visit.problem.type, createdAt: found },
          });
        }

        if (visit.note) {
          const { at: confirmedAt, concerns = [], ...note } = visit.note;
          const noteId = demoId(8, i + 1);
          await tx.careNote.create({
            data: {
              id: noteId,
              agencyId,
              visitId,
              language: caregiver.language,
              transcript: note.transcript,
              fields: note.fields,
              englishNote: note.english,
              localNote: note.local,
              changeInCondition: concerns.length > 0,
              suggestedConcerns: concerns,
              model: 'demo',
              progress: 'ready',
              status: 'confirmed',
              confirmedById: pick(userIds, visit.caregiver),
              confirmedAt: at(confirmedAt),
              createdAt: at(confirmedAt - 1),
            },
          });
          await tx.concern.createMany({
            data: concerns.map(({ type, summary, quote, englishText }) => ({
              agencyId,
              visitId,
              noteId,
              type,
              summary,
              quote,
              englishText,
              createdAt: at(confirmedAt),
            })),
          });
        }
      }

      if (options.pastDays) {
        await addPastVisits(tx, {
          agencyId,
          days: options.pastDays,
          base,
          officeUserId: demoId(5, 1),
          idFor: (n) => demoId(9, n),
        });
      }
    },
    { timeout: 60_000 },
  );
}
