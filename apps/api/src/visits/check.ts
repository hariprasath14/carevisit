import {
  checkInWindow,
  type CheckInput,
  type CheckResult,
  type ExceptionType,
  type ReasonNeeded,
} from '@carevisit/shared';
import type { SignedInUser } from '../auth/users';
import type { Db } from '../db';
import type { Prisma } from '../generated/prisma/client';
import { HttpError } from '../http-error';
import { getVisit } from './detail';
import { measureFence } from './fence';
import { visitsFor } from './list';
import { lockVisit } from './lock';
import { isCheckOutMissing, LATE_AFTER_MIN, visitStatus } from './status';

const MINUTE = 60_000;
/** A reading less exact than this is flagged for the office. */
export const WEAK_GPS_M = 100;

type CheckType = 'check_in' | 'check_out';

/**
 * Saves a check-in or check-out. The phone's reading is only a position: the distance,
 * the fence, lateness and the time all come from the server.
 * Sending the same check again returns the first one, so a lost answer is safe to retry.
 */
export async function checkVisit(
  db: Db,
  user: SignedInUser,
  visitId: string,
  type: CheckType,
  input: CheckInput,
): Promise<CheckResult> {
  const event = await db.$transaction(async (tx) => {
    // One check at a time for each visit, so a double tap cannot save two.
    await lockVisit(tx, user, visitId);
    const visit = await tx.visit.findFirst({
      where: { ...visitsFor(user), id: visitId },
      include: {
        events: { where: { type } },
        exceptions: { where: { status: 'open' }, select: { type: true } },
      },
    });
    if (!visit) throw new HttpError(404, 'This visit was not found');
    if (visit.events[0]) return visit.events[0];

    const now = new Date();
    refuseIfNotNow(visit, type, now);

    const position = { lat: input.lat, lng: input.lng };
    const fence = await measureFence(tx, user.agencyId, visit.clientId, position);
    const minutesPastStart = (now.getTime() - visit.scheduledStart.getTime()) / MINUTE;
    const late = type === 'check_in' && minutesPastStart > LATE_AFTER_MIN;
    const reasonRequired = late || !fence.insideFence;

    if (reasonRequired && !input.reasonCode) {
      const needed: ReasonNeeded = {
        reasonRequired: true,
        ...fence,
        minutesLate: late ? Math.floor(minutesPastStart) : null,
      };
      throw new HttpError(422, 'Say why first', needed);
    }

    const found: ExceptionType[] = [];
    if (!fence.insideFence) found.push('outside_fence');
    if (late) found.push('late_check_in');
    if (input.accuracyM > WEAK_GPS_M) found.push('weak_gps');
    // The office saw it as forgotten, so it stays for review when it comes after all.
    if (type === 'check_out' && isCheckOutMissing(visit, now)) found.push('missing_check_out');
    const alreadyOpen = visit.exceptions.map((one) => one.type);
    await tx.visitException.createMany({
      data: found
        .filter((one) => !alreadyOpen.includes(one))
        .map((one) => ({ agencyId: user.agencyId, visitId, type: one, createdAt: now })),
    });

    const times =
      type === 'check_in'
        ? { checkedInAt: now, checkedOutAt: null }
        : { checkedInAt: visit.checkedInAt, checkedOutAt: now };
    const hasOpenException = alreadyOpen.length + found.length > 0;
    await tx.visit.update({
      where: { id: visitId },
      data: { ...times, status: visitStatus({ ...visit, ...times, hasOpenException }, now) },
    });

    return tx.visitEvent.create({
      data: {
        agencyId: user.agencyId,
        visitId,
        type,
        ...position,
        accuracyM: input.accuracyM,
        ...fence,
        deviceTime: new Date(input.deviceTime),
        serverTime: now,
        // A reason is kept only when one was needed.
        reasonCode: reasonRequired ? (input.reasonCode ?? null) : null,
        reasonComment: reasonRequired ? input.reasonComment || null : null,
      },
    });
  });

  return {
    event: {
      distanceM: event.distanceM,
      insideFence: event.insideFence,
      serverTime: event.serverTime.toISOString(),
    },
    visit: await getVisit(db, user, visitId),
  };
}

function refuseIfNotNow(visit: Prisma.VisitModel, type: CheckType, now: Date): void {
  if (type === 'check_out') {
    if (!visit.checkedInAt) throw new HttpError(409, 'Check in first');
    // The office already gave it an end time. A later tap must not change that.
    if (visit.checkedOutAt) throw new HttpError(409, 'The office has already closed this visit');
    return;
  }
  const window = checkInWindow(visit, now);
  if (window === 'early') throw new HttpError(409, 'It is too early to check in');
  if (window === 'closed') throw new HttpError(409, 'This visit has already ended');
}
