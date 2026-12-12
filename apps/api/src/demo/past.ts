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

/**
 * Repeats today's plan on earlier days, as finished visits. A few were missed, some did not take
 * place, and the office filled in one forgotten check-out.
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

  const visits: Prisma.VisitCreateManyInput[] = [];
  const events: Prisma.VisitEventCreateManyInput[] = [];
  const tasks: Prisma.VisitTaskCreateManyInput[] = [];
  let forgotten: { visitId: string; checkedInAt: Date; checkedOutAt: Date } | undefined;

  for (const [i, plan] of today.entries()) {
    const { client, clientId, caregiverId, serviceType } = plan;
    const position = { lat: client.lat + (12 + (i % 6) * 7) / METRES_PER_DEGREE, lng: client.lng };
    const fence = await measureFence(tx, agencyId, clientId, position);

    for (let day = 1; day <= days; day += 1) {
      const n = day * 100 + i;
      if (n % 9 === 4) continue;
      const visitId = idFor(n);
      const scheduledStart = new Date(plan.scheduledStart.getTime() - day * DAY);
      const scheduledEnd = new Date(plan.scheduledEnd.getTime() - day * DAY);
      const isMissed = n % 47 === 12;
      const isForgotten = day === 1 && i === 2;
      const checkedInAt = new Date(scheduledStart.getTime() + wobble(n, 5) * MINUTE);
      const checkedOutAt = new Date(
        scheduledEnd.getTime() + (isForgotten ? 0 : wobble(n + 3, 4) * MINUTE),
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

      const check = { agencyId, visitId, ...position, ...fence, accuracyM: 6 + (n % 5) * 3 };
      events.push({ ...check, type: 'check_in', deviceTime: checkedInAt, serverTime: checkedInAt });
      if (isForgotten) forgotten = { visitId, checkedInAt, checkedOutAt };
      else {
        events.push({
          ...check,
          type: 'check_out',
          deviceTime: checkedOutAt,
          serverTime: checkedOutAt,
        });
      }
    }
  }

  await tx.visit.createMany({ data: visits });
  await tx.visitTask.createMany({ data: tasks });
  await tx.visitEvent.createMany({ data: events });

  if (!forgotten) return;
  const { visitId, checkedInAt, checkedOutAt } = forgotten;
  const approvedAt = new Date(checkedOutAt.getTime() + 90 * MINUTE);
  const reason = 'Caregiver confirmed by phone';
  await tx.visitException.create({
    data: {
      agencyId,
      visitId,
      type: 'missing_check_out',
      status: 'resolved',
      createdAt: new Date(checkedOutAt.getTime() + 30 * MINUTE),
      resolvedById: officeUserId,
      resolvedAt: approvedAt,
      resolutionNote: reason,
    },
  });
  await tx.auditLog.create({
    data: {
      agencyId,
      entity: 'visit',
      entityId: visitId,
      action: 'approved',
      before: {
        checkedInAt,
        checkedOutAt: null,
        status: 'in_progress',
        problems: ['missing_check_out'],
      },
      after: {
        checkedInAt,
        checkedOutAt,
        status: 'done',
        problems: [],
      },
      actorId: officeUserId,
      reason,
      createdAt: approvedAt,
    },
  });
}
