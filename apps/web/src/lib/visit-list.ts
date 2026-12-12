import { addDays, clockIn, todayIn, type BoardVisit, type VisitStatus } from '@carevisit/shared';
import { dayName, lookOf, statusNames, timeIn } from './board';

export interface VisitFilter {
  /** Part of a client's name, a caregiver's name or a street. */
  search: string;
  status: VisitStatus | null;
  caregiverId: string | null;
}

export const isStatus = (value: string | null): value is VisitStatus =>
  value !== null && Object.hasOwn(statusNames, value);

/** The visits that match everything chosen. */
export function filterVisits(visits: BoardVisit[], filter: VisitFilter): BoardVisit[] {
  const words = filter.search.trim().toLowerCase();
  return visits.filter(
    (visit) =>
      (!filter.status || lookOf(visit) === filter.status) &&
      (!filter.caregiverId || visit.caregiver.id === filter.caregiverId) &&
      [visit.client.name, visit.client.address, visit.caregiver.name].some((text) =>
        text.toLowerCase().includes(words),
      ),
  );
}

export interface VisitDay {
  date: string;
  visits: BoardVisit[];
}

/** Today first, then back in time. Days still to come are at the end, the nearest one first. */
export function byDay(visits: BoardVisit[], timeZone: string, today: string): VisitDay[] {
  const days = new Map<string, VisitDay>();
  for (const visit of visits) {
    const date = todayIn(timeZone, new Date(visit.scheduledStart));
    const day = days.get(date);
    if (day) day.visits.push(visit);
    else days.set(date, { date, visits: [visit] });
  }
  const list = [...days.values()];
  return [
    ...list.filter(({ date }) => date <= today).sort((a, b) => b.date.localeCompare(a.date)),
    ...list.filter(({ date }) => date > today).sort((a, b) => a.date.localeCompare(b.date)),
  ];
}

/** "Today, Sunday 13 December". */
export function dayTitle(date: string, today: string): string {
  const name = dayName(date);
  if (date === today) return `Today, ${name}`;
  if (date === addDays(today, -1)) return `Yesterday, ${name}`;
  return date === addDays(today, 1) ? `Tomorrow, ${name}` : name;
}

/** "9:00 – 10:30 am". */
export const timesText = (timeZone: string, start: string, end: string): string =>
  `${clockIn(timeZone, new Date(start))} – ${timeIn(timeZone, new Date(end))}`;

/** When the caregiver was there, in a few words. */
export function actualText(visit: BoardVisit, timeZone: string): string {
  const { checkedInAt, checkedOutAt, status, problems } = visit;
  if (!checkedInAt) return status === 'missed' ? 'No check-in' : 'Not yet';
  if (checkedOutAt) return timesText(timeZone, checkedInAt, checkedOutAt);
  const left = problems.includes('missing_check_out') ? 'no check-out' : 'now';
  return `${timeIn(timeZone, new Date(checkedInAt))} – ${left}`;
}
