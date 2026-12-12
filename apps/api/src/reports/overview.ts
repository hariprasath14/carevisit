import {
  addDays,
  daysBetween,
  hourIn,
  visitIssueSchema,
  type Overview,
  type ReportFilter,
} from '@carevisit/shared';
import type { SignedInUser } from '../auth/users';
import type { Db } from '../db';
import { findReportVisits, toCaregiver, toClient, type ReportVisit } from './visits';

/** The most rows a list in the overview has. */
const LIST = 5;
/** A visit this much shorter than planned is worth a mention. Less is only normal life. */
const SHORT_MINUTES = 15;

const isLate = ({ issues }: ReportVisit) => issues.includes('late_check_in');
const isMissed = ({ outcome }: ReportVisit) => outcome === 'missed';

const totalsOf = (visits: ReportVisit[]) => ({
  planned: visits.length,
  happened: visits.filter((visit) => !isMissed(visit)).length,
});

const barOf = (visits: ReportVisit[]) => {
  const missed = visits.filter(isMissed).length;
  const late = visits.filter(isLate).length;
  return { onTime: visits.length - missed - late, late, missed };
};

/** One bar for each hour of a single day, from the first visit to the last. Else one a day. */
function barsOf(visits: ReportVisit[], { from, to }: ReportFilter, timeZone: string) {
  if (from !== to) {
    return Array.from({ length: daysBetween(from, to) }, (_, i) => {
      const date = addDays(from, i);
      return { date, hour: null, ...barOf(visits.filter((visit) => visit.date === date)) };
    });
  }
  const hourOf = ({ row }: ReportVisit) => hourIn(timeZone, row.scheduledStart);
  const hours = visits.map(hourOf);
  const first = Math.min(...hours);
  return Array.from({ length: visits.length > 0 ? Math.max(...hours) - first + 1 : 0 }, (_, i) => {
    const hour = first + i;
    return { date: from, hour, ...barOf(visits.filter((visit) => hourOf(visit) === hour)) };
  });
}

const group = (visits: ReportVisit[], key: 'clientId' | 'caregiverId'): ReportVisit[][] => [
  ...Map.groupBy(visits, ({ row }) => row[key]).values(),
];

/** Clients who got less care than planned. Visits that wait for a review are left out. */
function shortOfCare(visits: ReportVisit[]): Overview['shortOfCare'] {
  const settled = visits.filter(({ minutes }) => minutes !== null);
  return group(settled, 'clientId')
    .flatMap((own) => {
      const [first] = own;
      const short = own.find(
        (visit) => !isMissed(visit) && visit.plannedMinutes - (visit.minutes ?? 0) >= SHORT_MINUTES,
      );
      const missed = own.filter(isMissed).length;
      const plannedMinutes = own.reduce((sum, visit) => sum + visit.plannedMinutes, 0);
      const minutes = own.reduce((sum, visit) => sum + (visit.minutes ?? 0), 0);
      if (!first || (!short && missed === 0) || minutes >= plannedMinutes) return [];
      const client = toClient(first.row);
      return [{ client, plannedMinutes, minutes, missed, shortOn: short?.date ?? null }];
    })
    .sort((a, b) => b.plannedMinutes - b.minutes - (a.plannedMinutes - a.minutes))
    .slice(0, LIST);
}

function lateCaregivers(visits: ReportVisit[]): Overview['lateCaregivers'] {
  return group(
    visits.filter((visit) => !isMissed(visit)),
    'caregiverId',
  )
    .flatMap((own) => {
      const [first] = own;
      const onTime = own.filter((visit) => !isLate(visit)).length;
      if (!first || onTime === own.length) return [];
      return [{ caregiver: toCaregiver(first.row), onTime, visits: own.length }];
    })
    .sort((a, b) => a.onTime / a.visits - b.onTime / b.visits)
    .slice(0, LIST);
}

/** How the days went, next to the same weekdays before. Only visits that should have started. */
export async function getOverview(
  db: Db,
  user: SignedInUser,
  filter: ReportFilter,
  now = new Date(),
): Promise<Overview> {
  const { from, to } = filter;
  const back = -7 * Math.ceil(daysBetween(from, to) / 7);
  const earlier = { ...filter, from: addDays(from, back), to: addDays(to, back) };
  const [visits = [], before = []] = (
    await Promise.all([filter, earlier].map((one) => findReportVisits(db, user, one, now)))
  ).map((found) => found.filter(({ outcome }) => outcome !== null));

  return {
    from,
    to,
    totals: {
      ...totalsOf(visits),
      toReview: visits.filter(({ outcome }) => outcome === 'to_review').length,
    },
    before: totalsOf(before),
    bars: barsOf(visits, filter, user.agency.timeZone),
    issues: visitIssueSchema.options.map((type) => ({
      type,
      count: visits.filter(({ issues }) => issues.includes(type)).length,
      before: before.filter(({ issues }) => issues.includes(type)).length,
      toReview: visits.filter(({ problems }) => problems.some((problem) => problem === type))
        .length,
    })),
    shortOfCare: shortOfCare(visits),
    lateCaregivers: lateCaregivers(visits),
    lateStarts: visits
      .filter(isLate)
      .sort((a, b) => b.minutesLate - a.minutesLate)
      .slice(0, LIST)
      .map(({ row, minutesLate }) => ({
        visitId: row.id,
        caregiver: toCaregiver(row),
        client: toClient(row),
        plannedStart: row.scheduledStart.toISOString(),
        plannedEnd: row.scheduledEnd.toISOString(),
        minutesLate,
      })),
  };
}
