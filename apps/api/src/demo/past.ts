import type { Prisma } from '../generated/prisma/client';
import { measureFence } from '../visits/fence';
import { careTasks } from './people';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const METRES_PER_DEGREE = 111_320;

interface PastOptions {
  agencyId: string;
  /** How many days back to go. */
  days: number;
  /** The demo hour, in milliseconds. */
  base: number;
  /** Who corrected a time. */
  officeUserId: string;
  idFor: (n: number) => string;
}

/** Small steps that look like chance, but are the same every time. */
const wobble = (n: number, size: number) => ((n * 7919) % (2 * size + 1)) - size;

/** How often somebody starts late, out of 23 visits. One number for each caregiver. */
const LATE_STARTS = [1, 4, 0, 2, 1, 5, 0, 1];

/** What went wrong at a visit, and how the office settled it. */
const settled = {
  late_check_in: { wait: 0, reason: 'Told the client by phone', code: 'transport_delay' },
  outside_fence: { wait: 0, reason: 'The client was at the clinic', code: 'client_elsewhere' },
  missing_check_out: { wait: 30, reason: 'Caregiver confirmed by phone', code: null },
} as const;

/**
 * Repeats today's plan on earlier days, as finished visits. Like in real life, some did not take
 * place, some were missed, and some started late, ended early or began away from the door. The
 * office has settled all of them.
 */
export async function addPastVisits(
  tx: Prisma.TransactionClient,
  { agencyId, days, base, officeUserId, idFor }: PastOptions,
): Promise<void> {
  const today = await tx.visit.findMany({
    where: { agencyId, scheduledStart: { lt: new Date(base + DAY / 2) } },
    orderBy: [{ scheduledStart: 'asc' }, { id: 'asc' }],
    include: { client: true },
  });
  const caregivers = [...new Set(today.map(({ caregiverId }) => caregiverId))].sort();

  const visits: Prisma.VisitCreateManyInput[] = [];
  const events: Prisma.VisitEventCreateManyInput[] = [];
  const tasks: Prisma.VisitTaskCreateManyInput[] = [];
  const problems: Prisma.VisitExceptionCreateManyInput[] = [];
  const changes: Prisma.AuditLogCreateManyInput[] = [];

  for (const [i, plan] of today.entries()) {
    const { client, clientId, caregiverId, serviceType } = plan;
    const northOf = (metres: number) => ({
      lat: client.lat + metres / METRES_PER_DEGREE,
      lng: client.lng,
    });
    const near = northOf(12 + (i % 6) * 7);
    const far = northOf(420 + (i % 5) * 90);
    const atDoor = { ...near, ...(await measureFence(tx, agencyId, clientId, near)) };
    const elsewhere = { ...far, ...(await measureFence(tx, agencyId, clientId, far)) };
    const lateStarts = LATE_STARTS[caregivers.indexOf(caregiverId) % LATE_STARTS.length] ?? 0;

    for (let day = 1; day <= days; day += 1) {
      const n = day * 100 + i;
      if (n % 9 === 4) continue;
      const visitId = idFor(n);
      const scheduledStart = new Date(plan.scheduledStart.getTime() - day * DAY);
      const scheduledEnd = new Date(plan.scheduledEnd.getTime() - day * DAY);
      const isMissed = n % 47 === 12;
      const isForgotten = (day === 1 && i === 2) || n % 89 === 30;
      const isAway = n % 61 === 20;
      const isLate = !isForgotten && !isAway && (n * 7) % 23 < lateStarts;
      const isShort = !isForgotten && !isLate && n % 37 === 8;
      const checkedInAt = new Date(
        scheduledStart.getTime() + (isLate ? 12 + (n % 5) * 5 : wobble(n, 5)) * MINUTE,
      );
      const checkedOutAt = new Date(
        scheduledEnd.getTime() +
          (isForgotten ? 0 : isShort ? -(18 + (n % 4) * 5) : wobble(n + 3, 4)) * MINUTE,
      );
      visits.push({
        id: visitId,
        agencyId,
        clientId,
        caregiverId,
        serviceType,
        scheduledStart,
        scheduledEnd,
        status: isMissed ? 'missed' : 'done',
        ...(isMissed ? {} : { checkedInAt, checkedOutAt }),
      });
      tasks.push(
        ...careTasks.map(({ key, label }, place) => {
          const done = !isMissed && (place < 3 || n % 4 > 0);
          return {
            agencyId,
            visitId,
            taskKey: key,
            label,
            position: place,
            done,
            doneAt: done ? new Date(checkedInAt.getTime() + (place + 1) * 8 * MINUTE) : null,
          };
        }),
      );
      if (isMissed) continue;

      const problem = isForgotten
        ? 'missing_check_out'
        : isAway
          ? 'outside_fence'
          : isLate
            ? 'late_check_in'
            : null;
      const reasonCode = problem && settled[problem].code;
      const check = {
        agencyId,
        visitId,
        ...(isAway ? elsewhere : atDoor),
        accuracyM: 6 + (n % 5) * 3,
      };
      events.push({
        ...check,
        type: 'check_in',
        reasonCode,
        deviceTime: checkedInAt,
        serverTime: checkedInAt,
      });
      if (!isForgotten) {
        events.push({
          ...check,
          type: 'check_out',
          // A late check-in does not need a reason again when leaving.
          reasonCode: isAway ? reasonCode : null,
          deviceTime: checkedOutAt,
          serverTime: checkedOutAt,
        });
      }
      if (!problem) continue;

      const { wait, reason } = settled[problem];
      const foundAt = isForgotten ? checkedOutAt : checkedInAt;
      const approvedAt = new Date(checkedOutAt.getTime() + 90 * MINUTE);
      problems.push({
        agencyId,
        visitId,
        type: problem,
        status: 'resolved',
        createdAt: new Date(foundAt.getTime() + wait * MINUTE),
        resolvedById: officeUserId,
        resolvedAt: approvedAt,
        resolutionNote: reason,
      });
      changes.push({
        agencyId,
        entity: 'visit',
        entityId: visitId,
        action: 'approved',
        before: {
          checkedInAt: checkedInAt.toISOString(),
          checkedOutAt: isForgotten ? null : checkedOutAt.toISOString(),
          status: isForgotten ? 'in_progress' : 'exception',
          problems: [problem],
        },
        after: {
          checkedInAt: checkedInAt.toISOString(),
          checkedOutAt: checkedOutAt.toISOString(),
          status: 'done',
          problems: [],
        },
        actorId: officeUserId,
        reason,
        createdAt: approvedAt,
      });
    }
  }

  await tx.visit.createMany({ data: visits });
  await tx.visitTask.createMany({ data: tasks });
  await tx.visitEvent.createMany({ data: events });
  await tx.visitException.createMany({ data: problems });
  await tx.auditLog.createMany({ data: changes });
}
