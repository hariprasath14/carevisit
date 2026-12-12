import type { VisitDetail, VisitTask } from '@carevisit/shared';
import type { SignedInUser } from '../auth/users';
import type { Db } from '../db';
import type { VisitTask as TaskRow } from '../generated/prisma/client';
import { HttpError } from '../http-error';
import { summaryDetails, toBoardVisit, visitsFor } from './list';

const toTask = (task: TaskRow): VisitTask => ({
  id: task.id,
  key: task.taskKey,
  label: task.label,
  done: task.done,
});

/** One visit, if this person may see it. Someone else's visit looks like one that does not exist. */
export async function getVisit(
  db: Db,
  user: SignedInUser,
  id: string,
  now = new Date(),
): Promise<VisitDetail> {
  const visit = await db.visit.findFirst({
    where: { ...visitsFor(user), id },
    include: {
      ...summaryDetails,
      tasks: { orderBy: { position: 'asc' } },
      events: { orderBy: { serverTime: 'asc' } },
    },
  });
  if (!visit) throw new HttpError(404, 'This visit was not found');
  const details = toBoardVisit(visit, now);
  const { fenceRadiusM, goodToKnow } = visit.client;
  return {
    ...details,
    client: { ...details.client, fenceRadiusM, goodToKnow },
    reasonSent: visit.events.some((event) => event.reasonCode !== null),
    checks: visit.events.map((event) => ({
      type: event.type,
      distanceM: event.distanceM,
      insideFence: event.insideFence,
      accuracyM: event.accuracyM,
      reasonCode: event.reasonCode,
      reasonComment: event.reasonComment,
    })),
    tasks: visit.tasks.map(toTask),
  };
}

/** Ticks or unticks a task. Only the visit's caregiver can, between check-in and check-out. */
export async function setTask(
  db: Db,
  user: SignedInUser,
  visitId: string,
  taskId: string,
  done: boolean,
): Promise<VisitTask> {
  const mine = { agencyId: user.agencyId, id: taskId, visitId, visit: visitsFor(user) };
  // The rule is part of the update itself, so a check-out at the same moment cannot slip past it.
  await db.visitTask.updateMany({
    where: {
      ...mine,
      // Ticking twice keeps the first time.
      done: !done,
      visit: { ...visitsFor(user), checkedInAt: { not: null }, checkedOutAt: null },
    },
    data: { done, doneAt: done ? new Date() : null },
  });
  const task = await db.visitTask.findFirst({ where: mine });
  if (!task) throw new HttpError(404, 'This task was not found');
  if (task.done !== done) {
    throw new HttpError(409, 'Tasks can only be changed between check-in and check-out');
  }
  return toTask(task);
}
