import {
  timesProblem,
  visitHistorySchema,
  visitTimesSchema,
  type ApproveVisit,
  type ExceptionType,
  type HistoryEntry,
  type ReviewQueue,
  type VisitDetail,
  type VisitHistory,
  type VisitRecord,
} from '@carevisit/shared';
import type { SignedInUser } from '../auth/users';
import type { Db } from '../db';
import type { Prisma } from '../generated/prisma/client';
import { HttpError } from '../http-error';
import { CONCERNS_SEEN } from '../notes/concerns';
import { getVisit, toVisitDetail, visitDetails } from './detail';
import { openProblems, summaryDetails, visitsFor } from './list';
import { lockVisit } from './lock';
import { CHECK_OUT_MISSING_AFTER_MIN, visitStatus } from './status';

const MINUTE = 60_000;
const APPROVED = 'approved';

/** When a missing check-out counts as a problem. */
const missingSince = (scheduledEnd: Date) =>
  new Date(scheduledEnd.getTime() + CHECK_OUT_MISSING_AFTER_MIN * MINUTE);

/** Everything the office still has to look at, on any day: visits with a problem, and new concerns. */
export async function listToReview(
  db: Db,
  user: SignedInUser,
  now = new Date(),
): Promise<ReviewQueue> {
  const newConcern = { status: 'open' as const };
  const concerns = await db.visit.findMany({
    where: { ...visitsFor(user), concerns: { some: newConcern } },
    include: {
      ...visitDetails,
      concerns: { where: newConcern, orderBy: { createdAt: 'desc' }, take: 1 },
    },
  });
  const since = ({ concerns: [newest] }: (typeof concerns)[number]) =>
    newest?.createdAt.getTime() ?? 0;

  const visits = await db.visit.findMany({
    where: {
      ...visitsFor(user),
      OR: [
        { exceptions: { some: { status: 'open' } } },
        // The same rule as isCheckOutMissing. These have no saved problem yet.
        {
          checkedInAt: { not: null },
          checkedOutAt: null,
          scheduledEnd: { lt: new Date(now.getTime() - CHECK_OUT_MISSING_AFTER_MIN * MINUTE) },
        },
      ],
    },
    orderBy: [{ scheduledStart: 'asc' }, { id: 'asc' }],
    include: visitDetails,
  });
  return {
    visits: visits.map((visit) => toVisitDetail(visit, now)),
    concerns: concerns
      .sort((a, b) => since(b) - since(a))
      .map((visit) => toVisitDetail(visit, now)),
  };
}

/**
 * Settles every open problem of a visit, with corrected times if the office gives them.
 * What the phone recorded stays in visit_events; the change itself goes to the audit log.
 */
export async function approveVisit(
  db: Db,
  user: SignedInUser,
  visitId: string,
  input: ApproveVisit,
): Promise<VisitDetail> {
  await db.$transaction(async (tx) => {
    await lockVisit(tx, user, visitId);
    const visit = await tx.visit.findFirst({
      where: { ...visitsFor(user), id: visitId },
      include: summaryDetails,
    });
    if (!visit) throw new HttpError(404, 'This visit was not found');

    const now = new Date();
    const problems = openProblems(visit, now);
    if (problems.length === 0) throw new HttpError(409, 'This visit was already reviewed');
    if (!sameProblems(problems, input.problems)) {
      throw new HttpError(409, 'This visit has changed since you opened it');
    }

    const times = correctedTimes(visit, problems, input, now);
    const status = visitStatus({ ...visit, ...times, hasOpenException: false }, now);
    await tx.visit.update({ where: { id: visitId }, data: { ...times, status } });

    const resolved = {
      status: 'resolved' as const,
      resolvedById: user.id,
      resolvedAt: now,
      resolutionNote: input.reason,
    };
    const saved = visit.exceptions.map(({ type }) => type);
    await tx.visitException.updateMany({
      where: { agencyId: user.agencyId, visitId, status: 'open' },
      data: resolved,
    });
    // A missing check-out is worked out when visits are read, so it may not be saved yet.
    await tx.visitException.createMany({
      data: problems
        .filter((type) => !saved.includes(type))
        .map((type) => ({
          agencyId: user.agencyId,
          visitId,
          type,
          createdAt: missingSince(visit.scheduledEnd),
          ...resolved,
        })),
    });

    const before = visitStatus({ ...visit, hasOpenException: true }, now);
    await tx.auditLog.create({
      data: {
        agencyId: user.agencyId,
        entity: 'visit',
        entityId: visitId,
        action: APPROVED,
        before: { ...asText(visit), status: before, problems },
        after: { ...asText(times), status, problems: [] },
        actorId: user.id,
        reason: input.reason,
        createdAt: now,
      },
    });
  });
  return getVisit(db, user, visitId);
}

interface Times {
  checkedInAt: Date | null;
  checkedOutAt: Date | null;
}

const asText = ({ checkedInAt, checkedOutAt }: Times) => ({
  checkedInAt: checkedInAt?.toISOString() ?? null,
  checkedOutAt: checkedOutAt?.toISOString() ?? null,
});

const sameProblems = (a: ExceptionType[], b: ExceptionType[]) =>
  a.length === new Set(b).size && a.every((type) => b.includes(type));

const refusals = {
  future: 'A time cannot be later than now',
  order: 'Check-out must be after check-in',
  far: 'These times are too far from the planned visit',
};

function correctedTimes(
  visit: Prisma.VisitModel,
  problems: ExceptionType[],
  input: ApproveVisit,
  now: Date,
): Times {
  const checkedInAt = input.checkedInAt ? new Date(input.checkedInAt) : visit.checkedInAt;
  const checkedOutAt = input.checkedOutAt ? new Date(input.checkedOutAt) : visit.checkedOutAt;
  if (!checkedInAt) throw new HttpError(409, 'Nobody has checked in to this visit');

  const missing = !visit.checkedOutAt && problems.includes('missing_check_out');
  if (missing && !checkedOutAt) throw new HttpError(400, 'Say when the visit ended');
  // The caregiver is still there and will check out.
  if (!missing && !visit.checkedOutAt && input.checkedOutAt) {
    throw new HttpError(409, 'This visit has not ended yet');
  }
  if (input.checkedInAt || input.checkedOutAt) {
    const { scheduledStart } = visit;
    const problem = timesProblem({ scheduledStart, checkedInAt, checkedOutAt }, now);
    if (problem) throw new HttpError(400, refusals[problem]);
  }
  return { checkedInAt, checkedOutAt };
}

/** The last time the office changed a time, for each of these visits. */
export async function findCorrections(
  db: Db,
  user: SignedInUser,
  visitIds: string[],
): Promise<Map<string, NonNullable<VisitRecord['correction']>>> {
  const approvals = await db.auditLog.findMany({
    where: {
      agencyId: user.agencyId,
      entity: 'visit',
      entityId: { in: visitIds },
      action: APPROVED,
    },
    orderBy: { createdAt: 'asc' },
    include: { actor: true },
  });
  return new Map(
    approvals
      .filter(({ before, after }) => {
        const [old, corrected] = [visitTimesSchema.parse(before), visitTimesSchema.parse(after)];
        return (
          old.checkedInAt !== corrected.checkedInAt || old.checkedOutAt !== corrected.checkedOutAt
        );
      })
      .map(({ entityId, actor, createdAt, reason }) => [
        entityId,
        { by: actor?.name ?? 'The office', at: createdAt.toISOString(), reason: reason ?? '' },
      ]),
  );
}

/** What the phone recorded, and what the office changed afterwards. */
export async function getHistory(
  db: Db,
  user: SignedInUser,
  visitId: string,
): Promise<VisitHistory> {
  const visit = await db.visit.findFirst({
    where: { ...visitsFor(user), id: visitId },
    include: {
      caregiver: true,
      events: true,
      notes: { where: { status: 'confirmed' }, include: { confirmedBy: true } },
    },
  });
  if (!visit) throw new HttpError(404, 'This visit was not found');
  const changes = await db.auditLog.findMany({
    where: {
      agencyId: user.agencyId,
      entity: 'visit',
      entityId: visitId,
      action: { in: [APPROVED, CONCERNS_SEEN] },
    },
    include: { actor: true },
  });
  const entries = [
    ...visit.events.map((event): HistoryEntry => ({
      type: event.type,
      at: event.serverTime.toISOString(),
      by: visit.caregiver.name,
      distanceM: event.distanceM,
    })),
    ...visit.notes.flatMap(({ confirmedAt, confirmedBy }): HistoryEntry[] =>
      confirmedAt && confirmedBy
        ? [{ type: 'note', at: confirmedAt.toISOString(), by: confirmedBy.name }]
        : [],
    ),
    // The shape of what was saved is checked below.
    ...changes.map(({ action, createdAt, actor, reason, before, after }) => ({
      type: action,
      at: createdAt.toISOString(),
      by: actor?.name ?? 'The office',
      ...(action === CONCERNS_SEEN ? (after as object) : { reason: reason ?? '', before, after }),
    })),
  ].sort((a, b) => a.at.localeCompare(b.at));
  return visitHistorySchema.parse({ entries });
}
