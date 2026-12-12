import {
  addDays,
  clockIn,
  daysBetween,
  todayIn,
  type ExceptionType,
  type ListedVisit,
  type Period,
  type VisitIssue,
  type VisitStatus,
} from '@carevisit/shared';
import { distanceText, lookOf, statusNames, timeIn } from './board';

const MINUTE = 60_000;
/** Leaving a little early is normal. From here on, the list says so. */
const LEFT_EARLY_MIN = 15;

/** What can go wrong, in the order the reports show it. */
export const issueNames: Record<VisitIssue, string> = {
  late_check_in: 'Started more than 10 minutes late',
  missed: 'Missed',
  outside_fence: 'Away from the client’s home',
  missing_check_out: 'No check-out',
  weak_gps: 'Weak GPS',
};

export const isStatus = (value: string | null): value is VisitStatus =>
  value !== null && Object.hasOwn(statusNames, value);

export const isIssue = (value: string | null): value is VisitIssue =>
  value !== null && Object.hasOwn(issueNames, value);

export interface VisitFilter {
  clientId: string | null;
  caregiverId: string | null;
  status: VisitStatus | null;
  issue: VisitIssue | null;
}

/** The visits that match everything chosen. */
export const filterVisits = (
  visits: ListedVisit[],
  { clientId, caregiverId, status, issue }: Partial<VisitFilter>,
): ListedVisit[] =>
  visits.filter(
    (visit) =>
      (!clientId || visit.client.id === clientId) &&
      (!caregiverId || visit.caregiver.id === caregiverId) &&
      (!status || lookOf(visit) === status) &&
      (!issue || visit.issues.includes(issue)),
  );

export type RowKind = 'client' | 'caregiver';

export interface WeekRow {
  person: ListedVisit['client'] | ListedVisit['caregiver'];
  /** One list of visits for each day. */
  days: ListedVisit[][];
}

/** The visits as a grid: one row for each client or caregiver, by name, and one column a day. */
export function weekGrid(
  visits: ListedVisit[],
  kind: RowKind,
  { from, to }: Period,
  timeZone: string,
): WeekRow[] {
  const dates = Array.from({ length: daysBetween(from, to) }, (_, i) => addDays(from, i));
  const rows = new Map<string, WeekRow>();
  for (const visit of visits) {
    const person = visit[kind];
    const row = rows.get(person.id) ?? { person, days: dates.map(() => []) };
    rows.set(person.id, row);
    row.days[dates.indexOf(todayIn(timeZone, new Date(visit.scheduledStart)))]?.push(visit);
  }
  return [...rows.values()].sort((a, b) => a.person.name.localeCompare(b.person.name));
}

const minutesBetween = (from: string, to: string | number): number =>
  Math.floor(((typeof to === 'number' ? to : Date.parse(to)) - Date.parse(from)) / MINUTE);

/** "22 min late", or null for a start that was more or less on time. */
export function lateText(visit: ListedVisit): string | null {
  if (!visit.checkedInAt || !visit.issues.includes('late_check_in')) return null;
  return `${minutesBetween(visit.scheduledStart, visit.checkedInAt)} min late`;
}

/** "Left 34 min early", or null. */
export function leftEarlyText({ checkedOutAt, scheduledEnd }: ListedVisit): string | null {
  const early = checkedOutAt ? minutesBetween(checkedOutAt, scheduledEnd) : 0;
  return early >= LEFT_EARLY_MIN ? `Left ${early} min early` : null;
}

/** What needs attention at a visit, in two or three words. Null when all is well. */
export function troubleText(visit: ListedVisit, now: number): string | null {
  const has = (problem: ExceptionType) => visit.problems.includes(problem);
  if (visit.status === 'missed') return 'No check-in';
  if (visit.status === 'late') return `${minutesBetween(visit.scheduledStart, now)} min late`;
  if (has('missing_check_out')) return visit.checkedOutAt ? 'Late check-out' : 'No check-out';
  if (has('outside_fence')) {
    return visit.awayM === null ? 'Away' : `${distanceText(visit.awayM)} away`;
  }
  if (has('late_check_in')) return lateText(visit) ?? 'Late';
  return has('weak_gps') ? 'Weak GPS' : null;
}

/** How bad a problem was that the page is looking for. It may be settled since. */
export function issueText(visit: ListedVisit, issue: VisitIssue | null): string | null {
  if (issue === 'late_check_in') return lateText(visit);
  if (issue === 'outside_fence' && visit.awayM !== null) return `${distanceText(visit.awayM)} away`;
  return null;
}

/** "9:00 – 10:30 am", or "11:30 pm – 12:30 am" when the half of the day changes. */
export function timesText(timeZone: string, start: string, end: string): string {
  const [from, to] = [timeIn(timeZone, new Date(start)), timeIn(timeZone, new Date(end))];
  const sameHalf = from.slice(-2) === to.slice(-2);
  return `${sameHalf ? clockIn(timeZone, new Date(start)) : from} – ${to}`;
}
