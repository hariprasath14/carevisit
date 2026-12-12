import {
  hoursText,
  sumHours,
  type HoursReport,
  type Overview,
  type VisitIssue,
} from '@carevisit/shared';
import { clockHour, countText, dayColumn, dayName, weekdayName } from './board';
import type { Length } from './period';
import { issueNames } from './visit-list';

/** Less than this is only the few minutes everybody is early or late. */
const SMALL_DIFFERENCE_MIN = 10;

interface Shown {
  length: Length;
  /** True when today is part of it, so there may be more to come. */
  isNow: boolean;
}

/** "101 of 103 visits happened so far this week. 2 were missed." */
export function overviewTitle({ from, totals }: Overview, { length, isNow }: Shown): string {
  const { planned, happened } = totals;
  const missed = planned - happened;
  const when =
    length === 'day'
      ? isNow
        ? ' so far today'
        : ` on ${weekdayName(from)}`
      : isNow
        ? ' so far this week'
        : '';
  const first = `${happened} of ${countText(planned, 'visit')} happened${when}.`;
  return missed > 0 ? `${first} ${missed} ${missed === 1 ? 'was' : 'were'} missed.` : first;
}

/** "week before", or "Saturday before". */
export const beforeName = ({ from }: Overview, length: Length): string =>
  length === 'day' ? `${weekdayName(from)} before` : 'week before';

/** "The week before, 108 of 111 happened." Null when there was nothing. */
export function beforeText(overview: Overview, length: Length): string | null {
  const { planned, happened } = overview.before;
  if (planned === 0) return null;
  return `The ${beforeName(overview, length)}, ${happened} of ${planned} happened.`;
}

/** "4 visits still need your review." */
export const reviewText = (count: number): string =>
  `${countText(count, 'visit')} still ${count === 1 ? 'needs' : 'need'} your review.`;

/** What went wrong, in a fixed order. Weak GPS is rare, so it shows only when there was some. */
export const issuesOf = ({ issues }: Overview): Overview['issues'] =>
  (Object.keys(issueNames) as VisitIssue[]).flatMap((type) =>
    issues.filter(
      (issue) => issue.type === type && (type !== 'weak_gps' || issue.count + issue.before > 0),
    ),
  );

/** The word under a bar, and what it stands for in full. */
export function barNames({ date, hour }: Overview['bars'][number]): {
  short: string;
  long: string;
} {
  if (hour === null) return { short: dayColumn(date), long: dayName(date) };
  return { short: clockHour(hour), long: `Planned from ${clockHour(hour)}` };
}

/** Why a client got less care. */
export function shortReason(
  { missed, shortOn }: Overview['shortOfCare'][number],
  length: Length,
): string {
  if (missed > 0) return countText(missed, 'missed visit');
  return length === 'day' || !shortOn ? 'Short visit' : `Short visit on ${weekdayName(shortOn)}`;
}

/** "−1h 12m" or "+4m", and whether it is enough less to stand out. */
export function differenceText(minutes: number): { text: string; isMuchLess: boolean } {
  const sign = minutes < 0 ? '−' : minutes > 0 ? '+' : '';
  return {
    text: `${sign}${hoursText(Math.abs(minutes))}`,
    isMuchLess: minutes <= -SMALL_DIFFERENCE_MIN,
  };
}

/** The hours of everybody in a report together. */
export const everybodysHours = ({ caregivers }: HoursReport) =>
  sumHours(caregivers.flatMap(({ visits }) => visits));
