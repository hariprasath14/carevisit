import {
  minutesWorked,
  todayIn,
  type ExceptionType,
  type ListedVisit,
  type People,
  type ReportFilter,
  type VisitIssue,
  type VisitsBetween,
} from '@carevisit/shared';
import type { SignedInUser } from '../auth/users';
import type { Db } from '../db';
import type { Prisma } from '../generated/prisma/client';
import { openProblems, startsBetween, toBoardVisit, visitsFor } from '../visits/list';
import { findCorrections } from '../visits/review';
import { LATE_AFTER_MIN, visitStatus } from '../visits/status';

const MINUTE = 60_000;

const reportDetails = {
  client: true,
  caregiver: true,
  exceptions: { select: { type: true, status: true }, orderBy: { createdAt: 'asc' } },
  events: true,
} satisfies Prisma.VisitInclude;

type ReportRow = Prisma.VisitGetPayload<{ include: typeof reportDetails }>;

/**
 * How a visit ended. A visit with an open problem is never counted as finished, so every report
 * leaves out the same ones. Null for a visit that has not started yet.
 */
export type Outcome = 'finished' | 'to_review' | 'missed' | 'under_way';

export interface ReportVisit {
  /** With the open problems only. */
  row: ReportRow;
  /** The day it was planned to start, where the agency is. */
  date: string;
  outcome: Outcome | null;
  /** What the office still has to look at. */
  problems: ExceptionType[];
  /** Everything that went wrong, also what is settled. */
  issues: VisitIssue[];
  minutesLate: number;
  awayM: number | null;
  plannedMinutes: number;
  /** Null until the visit is finished and settled. A missed visit has 0. */
  minutes: number | null;
}

function toReportVisit(found: ReportRow, timeZone: string, now: Date): ReportVisit {
  const row = { ...found, exceptions: found.exceptions.filter(({ status }) => status === 'open') };
  const { scheduledStart, scheduledEnd, checkedInAt, checkedOutAt } = row;
  const problems = openProblems(row, now);
  const status = visitStatus({ ...row, hasOpenException: problems.length > 0 }, now);

  let outcome: Outcome | null = null;
  if (status === 'missed') outcome = 'missed';
  else if (checkedInAt) {
    if (problems.length > 0) outcome = 'to_review';
    else outcome = checkedOutAt ? 'finished' : 'under_way';
  }

  // The office may have corrected the time since, so being late comes from the times.
  const late = checkedInAt ? (checkedInAt.getTime() - scheduledStart.getTime()) / MINUTE : 0;
  const isLate = late > LATE_AFTER_MIN;
  const issues: VisitIssue[] = openProblems(found, now).filter(
    (type) => type !== 'late_check_in' || isLate || problems.includes(type),
  );
  if (isLate && !issues.includes('late_check_in')) issues.unshift('late_check_in');
  if (outcome === 'missed') issues.push('missed');

  let minutes: number | null = null;
  if (outcome === 'missed') minutes = 0;
  else if (outcome === 'finished' && checkedInAt && checkedOutAt) {
    minutes = minutesWorked(checkedInAt, checkedOutAt);
  }
  const away = row.events.filter(({ insideFence }) => !insideFence);
  return {
    row,
    date: todayIn(timeZone, scheduledStart),
    outcome,
    problems,
    issues,
    minutesLate: Math.max(0, Math.floor(late)),
    awayM: away.length > 0 ? Math.max(...away.map(({ distanceM }) => distanceM)) : null,
    plannedMinutes: minutesWorked(scheduledStart, scheduledEnd),
    minutes,
  };
}

/** The visits of a report, the earliest first. Every report and file starts here. */
export async function findReportVisits(
  db: Db,
  user: SignedInUser,
  { from, to, clientId, caregiverId }: ReportFilter,
  now: Date,
): Promise<ReportVisit[]> {
  const { timeZone } = user.agency;
  const rows = await db.visit.findMany({
    where: {
      ...visitsFor(user),
      ...(clientId ? { clientId } : {}),
      ...(caregiverId ? { caregiverId } : {}),
      scheduledStart: await startsBetween(db, { from, to }, timeZone),
    },
    orderBy: [{ scheduledStart: 'asc' }, { id: 'asc' }],
    include: reportDetails,
  });
  return rows.map((row) => toReportVisit(row, timeZone, now));
}

export const toClient = ({ client }: ReportRow) => ({
  id: client.id,
  name: client.name,
  address: client.address,
  photo: client.photo,
});

export const toCaregiver = ({ caregiver }: ReportRow) => ({
  id: caregiver.id,
  name: caregiver.name,
  photo: caregiver.photo,
});

/** Every visit between two days, for the office to look through. */
export async function listVisitsBetween(
  db: Db,
  user: SignedInUser,
  filter: ReportFilter,
  now = new Date(),
): Promise<VisitsBetween> {
  const visits = await findReportVisits(db, user, filter, now);
  const corrections = await findCorrections(
    db,
    user,
    visits.filter(({ row }) => row.checkedInAt).map(({ row }) => row.id),
  );
  return {
    from: filter.from,
    to: filter.to,
    visits: visits.map(({ row, issues, awayM }): ListedVisit => {
      const checkIn = row.events.find(({ type }) => type === 'check_in');
      return {
        ...toBoardVisit(row, now),
        issues,
        checkIn: checkIn
          ? { distanceM: checkIn.distanceM, insideFence: checkIn.insideFence }
          : null,
        awayM,
        isCorrected: corrections.has(row.id),
      };
    }),
  };
}

/** Everybody in the agency, for the filters. */
export async function listPeople(db: Db, { agencyId }: SignedInUser): Promise<People> {
  const byName = {
    where: { agencyId },
    orderBy: [{ name: 'asc' as const }, { id: 'asc' as const }],
  };
  const [clients, caregivers] = await Promise.all([
    db.client.findMany({ ...byName, select: { id: true, name: true, address: true, photo: true } }),
    db.caregiver.findMany({ ...byName, select: { id: true, name: true, photo: true } }),
  ]);
  return { clients, caregivers };
}
