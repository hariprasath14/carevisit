import { todayIn, type VisitList, type VisitSummary } from '@carevisit/shared';
import type { SignedInUser } from '../auth/users';
import type { Db } from '../db';
import type { Prisma } from '../generated/prisma/client';
import { visitStatus } from './status';

/** The visits a person may see: a caregiver only their own, the office the whole agency. */
export function visitsFor(user: SignedInUser): Prisma.VisitWhereInput {
  if (user.role === 'coordinator') return { agencyId: user.agencyId };
  if (!user.caregiver) throw new Error('A caregiver account has no caregiver');
  return { agencyId: user.agencyId, caregiverId: user.caregiver.id };
}

export const summaryDetails = {
  client: true,
  caregiver: true,
  exceptions: { where: { status: 'open' }, select: { id: true }, take: 1 },
} satisfies Prisma.VisitInclude;

/** Works the status out fresh, so a late visit shows as late even before the next job runs. */
export function toSummary(
  visit: Prisma.VisitGetPayload<{ include: typeof summaryDetails }>,
  now: Date,
): VisitSummary {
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

/** When a date starts and ends where the agency is. Handles clock changes. */
async function dayRange(db: Db, date: string, timeZone: string): Promise<{ from: Date; to: Date }> {
  const rows = await db.$queryRaw<{ from: Date; to: Date }[]>`
    SELECT ${date}::date::timestamp AT TIME ZONE ${timeZone} AS "from",
           (${date}::date + 1)::timestamp AT TIME ZONE ${timeZone} AS "to"`;
  const range = rows[0];
  if (!range) throw new Error('Could not work out the day');
  return range;
}

export async function listVisits(
  db: Db,
  user: SignedInUser,
  wantedDate?: string,
  now = new Date(),
): Promise<VisitList> {
  const { timeZone } = user.agency;
  const date = wantedDate ?? todayIn(timeZone, now);
  const { from, to } = await dayRange(db, date, timeZone);
  const visits = await db.visit.findMany({
    where: { ...visitsFor(user), scheduledStart: { gte: from, lt: to } },
    include: summaryDetails,
    orderBy: [{ scheduledStart: 'asc' }, { id: 'asc' }],
  });
  return { date, visits: visits.map((visit) => toSummary(visit, now)) };
}
