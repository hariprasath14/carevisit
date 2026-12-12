import {
  todayIn,
  type Board,
  type BoardVisit,
  type ExceptionType,
  type Period,
  type VisitList,
  type VisitSummary,
  type VisitsBetween,
} from '@carevisit/shared';
import type { SignedInUser } from '../auth/users';
import type { Db } from '../db';
import type { Prisma } from '../generated/prisma/client';
import { isCheckOutMissing, visitStatus } from './status';

/** The visits a person may see: a caregiver only their own, the office the whole agency. */
export function visitsFor(user: SignedInUser): Prisma.VisitWhereInput {
  if (user.role === 'coordinator') return { agencyId: user.agencyId };
  if (!user.caregiver) throw new Error('A caregiver account has no caregiver');
  return { agencyId: user.agencyId, caregiverId: user.caregiver.id };
}

export const summaryDetails = {
  client: true,
  caregiver: true,
  exceptions: {
    where: { status: 'open' },
    select: { type: true },
    orderBy: { createdAt: 'asc' },
  },
} satisfies Prisma.VisitInclude;

type VisitRow = Prisma.VisitGetPayload<{ include: typeof summaryDetails }>;

/** Works the status out fresh, so a late visit shows as late without anything being saved. */
export function toSummary(visit: VisitRow, now: Date): VisitSummary {
  const { client, caregiver, exceptions } = visit;
  return {
    id: visit.id,
    client: { id: client.id, name: client.name, address: client.address },
    caregiver: { id: caregiver.id, name: caregiver.name },
    serviceType: visit.serviceType,
    scheduledStart: visit.scheduledStart.toISOString(),
    scheduledEnd: visit.scheduledEnd.toISOString(),
    status: visitStatus({ ...visit, hasOpenException: exceptions.length > 0 }, now),
  };
}

/** What the office still has to look at. A missing check-out is worked out, so no job has to run. */
export function openProblems(visit: VisitRow, now: Date): ExceptionType[] {
  const problems = new Set<ExceptionType>(visit.exceptions.map(({ type }) => type));
  if (isCheckOutMissing(visit, now)) problems.add('missing_check_out');
  return [...problems];
}

/** Adds where the visit is, who to call and what needs a look. */
export function toBoardVisit(visit: VisitRow, now: Date): BoardVisit {
  const summary = toSummary(visit, now);
  return {
    ...summary,
    client: { ...summary.client, lat: visit.client.lat, lng: visit.client.lng },
    caregiver: {
      ...summary.caregiver,
      phone: visit.caregiver.phone,
      photo: visit.caregiver.photo,
    },
    checkedInAt: visit.checkedInAt?.toISOString() ?? null,
    checkedOutAt: visit.checkedOutAt?.toISOString() ?? null,
    problems: openProblems(visit, now),
  };
}

/**
 * Finds what starts between two days, both included, where the agency is. Handles clock changes.
 */
export async function startsBetween(
  db: Db,
  { from, to }: Period,
  timeZone: string,
): Promise<{ gte: Date; lt: Date }> {
  const rows = await db.$queryRaw<{ gte: Date; lt: Date }[]>`
    SELECT ${from}::date::timestamp AT TIME ZONE ${timeZone} AS "gte",
           (${to}::date + 1)::timestamp AT TIME ZONE ${timeZone} AS "lt"`;
  const range = rows[0];
  if (!range) throw new Error('Could not work out the days');
  return range;
}

/** The visits this person may see that start on one day, today if no date is given. */
async function visitsOn(db: Db, user: SignedInUser, now: Date, wantedDate?: string) {
  const { timeZone } = user.agency;
  const date = wantedDate ?? todayIn(timeZone, now);
  return {
    date,
    query: {
      where: {
        ...visitsFor(user),
        scheduledStart: await startsBetween(db, { from: date, to: date }, timeZone),
      },
      orderBy: [{ scheduledStart: 'asc' }, { id: 'asc' }],
    } satisfies Prisma.VisitFindManyArgs,
  };
}

export async function listVisits(
  db: Db,
  user: SignedInUser,
  wantedDate?: string,
  now = new Date(),
): Promise<VisitList> {
  const { date, query } = await visitsOn(db, user, now, wantedDate);
  const visits = await db.visit.findMany({ ...query, include: summaryDetails });
  return { date, visits: visits.map((visit) => toSummary(visit, now)) };
}

/** The office's view of a day. */
export async function getBoard(
  db: Db,
  user: SignedInUser,
  wantedDate?: string,
  now = new Date(),
): Promise<Board> {
  const { date, query } = await visitsOn(db, user, now, wantedDate);
  const visits = await db.visit.findMany({ ...query, include: summaryDetails });
  return { date, visits: visits.map((visit) => toBoardVisit(visit, now)) };
}

/** Every visit between two days, for the office to search. */
export async function listVisitsBetween(
  db: Db,
  user: SignedInUser,
  period: Period,
  now = new Date(),
): Promise<VisitsBetween> {
  const [visits, caregivers] = await Promise.all([
    db.visit.findMany({
      where: {
        ...visitsFor(user),
        scheduledStart: await startsBetween(db, period, user.agency.timeZone),
      },
      orderBy: [{ scheduledStart: 'asc' }, { id: 'asc' }],
      include: summaryDetails,
    }),
    db.caregiver.findMany({
      where: { agencyId: user.agencyId },
      select: { id: true, name: true },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    }),
  ]);
  return { ...period, visits: visits.map((visit) => toBoardVisit(visit, now)), caregivers };
}
