import {
  clockIn,
  hourIn,
  type BoardVisit,
  type ExceptionType,
  type ReasonCode,
  type ServiceType,
  type VisitStatus,
} from '@carevisit/shared';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/** How often an open page asks the server for news. */
export const REFRESH_MS = 10_000;

/** "36 m", or "1.9 km" from a kilometre up. */
export const distanceText = (metres: number): string =>
  metres < 1000 ? `${Math.round(metres)} m` : `${(metres / 1000).toFixed(1)} km`;

export const firstName = (name: string): string => name.split(' ')[0] ?? name;

/** A time with its half of the day, such as "5:28 pm". */
export function timeIn(timeZone: string, time: Date): string {
  return `${clockIn(timeZone, time)} ${hourIn(timeZone, time) < 12 ? 'am' : 'pm'}`;
}

/** A calendar day such as "Saturday 12 December". */
export const dayName = (date: string): string =>
  new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })
    .format(new Date(`${date}T00:00:00Z`))
    .replace(',', '');

/** A calendar day such as "12 Dec". */
export const dayShort = (date: string): string =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short' }).format(
    new Date(`${date}T00:00:00Z`),
  );

/** A column for one day, such as "Sat 12". */
export const dayColumn = (date: string): string =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'short', day: 'numeric' })
    .format(new Date(`${date}T00:00:00Z`))
    .replace(',', '');

/** A full hour such as "9 am", from 0 to 23. */
export const clockHour = (hour: number): string =>
  `${((hour + 11) % 12) + 1} ${hour < 12 ? 'am' : 'pm'}`;

/** "Saturday". */
export const weekdayName = (date: string): string => dayName(date).split(' ')[0] ?? '';

/** "1 visit", "2 visits". */
export const countText = (count: number, word: string): string =>
  `${count} ${word}${count === 1 ? '' : 's'}`;

/** In the order the day's counts are shown. */
export const statusNames: Record<VisitStatus, string> = {
  done: 'Done',
  in_progress: 'Under way',
  exception: 'To review',
  late: 'Late',
  missed: 'Missed',
  scheduled: 'To come',
};

export const serviceNames: Record<ServiceType, string> = {
  personal_care: 'Personal care',
  companion_care: 'Companion care',
  meal_help: 'Meal help',
};

export function problemName(type: ExceptionType, visit: BoardVisit): string {
  if (type === 'missing_check_out') return visit.checkedOutAt ? 'Late check-out' : 'No check-out';
  return {
    outside_fence: 'Away from the client’s home',
    late_check_in: 'Late check-in',
    weak_gps: 'Weak GPS',
  }[type];
}

export const reasonNames: Record<ReasonCode, string> = {
  client_elsewhere: 'The client is somewhere else today',
  gps_wrong: 'My GPS is wrong',
  address_wrong: 'The address is wrong',
  transport_delay: 'Getting here took longer',
  previous_visit_ran_over: 'My last visit ran over',
  other: 'Something else',
};

/**
 * The status the office sees. A problem during a visit already needs a review, before check-out.
 * Cards, counts and the visit panel all use this, so they always agree.
 */
export const lookOf = ({ status, problems }: BoardVisit): VisitStatus =>
  status === 'in_progress' && problems.length > 0 ? 'exception' : status;

/** How many visits have each status, in the order of `statusNames`. Leaves out the empty ones. */
export function countLooks(visits: BoardVisit[]): { status: VisitStatus; count: number }[] {
  return (Object.keys(statusNames) as VisitStatus[])
    .map((status) => ({
      status,
      count: visits.filter((visit) => lookOf(visit) === status).length,
    }))
    .filter(({ count }) => count > 0);
}

/** The short word under a client's name. */
export function shortStatus(visit: BoardVisit, timeZone: string, now: number): string {
  switch (lookOf(visit)) {
    case 'exception':
      return 'Review';
    case 'in_progress':
      return visit.checkedInAt ? `In ${clockIn(timeZone, new Date(visit.checkedInAt))}` : 'In';
    case 'scheduled':
      return clockIn(timeZone, new Date(visit.scheduledStart));
    case 'done':
      return 'Done';
    case 'late':
      return `${minutesLate(visit, now)} min`;
    case 'missed':
      return 'Missed';
  }
}

export const minutesLate = (visit: BoardVisit, now: number): number =>
  Math.floor((now - Date.parse(visit.scheduledStart)) / MINUTE);

/** Where the day lies, seen from the agency's today. */
export type When = 'past' | 'today' | 'future';

interface Headline {
  title: string;
  text: string | null;
  /** Someone to phone now. */
  call: BoardVisit['caregiver'] | null;
}

/** The one thing the office should know first. */
export function headlineFor(visits: BoardVisit[], when: When, timeZone: string): Headline {
  const only = (status: VisitStatus) => visits.filter((visit) => visit.status === status);
  const due = (visit: BoardVisit) => clockIn(timeZone, new Date(visit.scheduledStart));
  const plain = (title: string): Headline => ({ title, text: null, call: null });
  const finished = visits.filter(({ checkedOutAt }) => checkedOutAt).length;
  const count = visits.length === 1 ? '1 visit' : `${visits.length} visits`;

  if (visits.length === 0) return plain('No visits planned');
  if (when === 'future') return plain(`${count} planned`);
  if (when === 'past') {
    return plain(
      finished === visits.length
        ? 'Every visit was completed'
        : `${finished} of ${count} completed`,
    );
  }

  const [late, ...moreLate] = only('late');
  const [missed, ...moreMissed] = only('missed');
  if (late) {
    const more = moreLate.length + (missed ? 1 + moreMissed.length : 0);
    return {
      title: `${firstName(late.client.name)} is still waiting for ${firstName(late.caregiver.name)}`,
      text: [
        `${firstName(late.caregiver.name)} was due at ${due(late)}.`,
        missed && more === 1
          ? `${firstName(missed.client.name)}’s ${due(missed)} visit was missed too.`
          : more > 0
            ? `${more} more ${more === 1 ? 'visit is' : 'visits are'} late or missed.`
            : '',
      ]
        .join(' ')
        .trim(),
      call: late.caregiver,
    };
  }
  if (missed) {
    return {
      title:
        moreMissed.length > 0
          ? `${moreMissed.length + 1} visits were missed`
          : `${firstName(missed.client.name)}’s visit was missed`,
      text: `${firstName(missed.caregiver.name)} was due at ${due(missed)} and never checked in.`,
      call: missed.caregiver,
    };
  }
  const toReview = visits.filter((visit) => lookOf(visit) === 'exception').length;
  if (toReview > 0)
    return plain(toReview === 1 ? '1 visit needs a look' : `${toReview} visits need a look`);
  return plain(
    finished === visits.length ? 'Every visit is done' : 'Everyone is where they should be',
  );
}

export interface CaregiverDay {
  caregiver: BoardVisit['caregiver'];
  visits: BoardVisit[];
}

/** The day's visits for each caregiver, by name. */
export function byCaregiver(visits: BoardVisit[]): CaregiverDay[] {
  const days = new Map<string, CaregiverDay>();
  for (const visit of visits) {
    const day = days.get(visit.caregiver.id);
    if (day) day.visits.push(visit);
    else days.set(visit.caregiver.id, { caregiver: visit.caregiver, visits: [visit] });
  }
  return [...days.values()].sort((a, b) => a.caregiver.name.localeCompare(b.caregiver.name));
}

/** What a caregiver is doing now, in a few words. */
export function doingNow(
  { visits }: CaregiverDay,
  when: When,
  timeZone: string,
): { text: string; alert: boolean } {
  const first = (status: VisitStatus) => visits.find((visit) => visit.status === status);
  const late = first('late');
  if (late) return { text: `Late to ${firstName(late.client.name)}`, alert: true };
  // After a forgotten check-out, the caregiver is most likely not there any more.
  const forgot = ({ problems }: BoardVisit) => problems.includes('missing_check_out');
  const here = visits.find((visit) => visit.status === 'in_progress' && !forgot(visit));
  if (here && when === 'today') {
    return { text: `With ${firstName(here.client.name)}`, alert: false };
  }
  const next = first('scheduled');
  if (next) {
    const start = clockIn(timeZone, new Date(next.scheduledStart));
    return { text: `${when === 'future' ? 'Starts' : 'Next at'} ${start}`, alert: false };
  }
  return { text: visits.some(forgot) ? 'No check-out' : 'Finished', alert: false };
}

export interface TimeAxis {
  start: number;
  end: number;
  hours: { time: number; label: string }[];
}

/** From the half hour before the first visit to the half hour after the last. At least ten hours. */
export function timeAxis(visits: BoardVisit[], timeZone: string): TimeAxis {
  const starts = visits.map((visit) => Date.parse(visit.scheduledStart));
  const ends = visits.map((visit) => Date.parse(visit.scheduledEnd));
  const first = Math.min(...starts);
  // Some time zones are half an hour off, so the minutes come from the clock there.
  const minutes = Number(clockIn(timeZone, new Date(first)).split(':')[1]);
  const start = first - (minutes % 30) * MINUTE - (first % MINUTE);
  const halfHours = Math.max(20, Math.ceil((Math.max(...ends) - start) / (HOUR / 2)));
  const firstHour = minutes < 30 ? start : start + HOUR / 2;
  const end = start + (halfHours * HOUR) / 2;
  return {
    start,
    end,
    hours: Array.from({ length: Math.ceil((end - firstHour) / HOUR) }, (_, i) => {
      const time = firstHour + i * HOUR;
      const [hour] = clockIn(timeZone, new Date(time)).split(':');
      return { time, label: `${hour} ${hourIn(timeZone, new Date(time)) < 12 ? 'am' : 'pm'}` };
    }),
  };
}

/** What changed since the last look, for a short message. Only check-ins and check-outs. */
export function newsBetween(
  before: BoardVisit[],
  after: BoardVisit[],
): {
  visitId: string;
  text: string;
} | null {
  for (const visit of after) {
    const old = before.find(({ id }) => id === visit.id);
    if (!old) continue;
    const who = `${firstName(visit.caregiver.name)} just checked`;
    const place = `${firstName(visit.client.name)}’s`;
    if (!old.checkedOutAt && visit.checkedOutAt) {
      return { visitId: visit.id, text: `${who} out from ${place}` };
    }
    if (!old.checkedInAt && visit.checkedInAt) {
      return { visitId: visit.id, text: `${who} in at ${place}` };
    }
  }
  return null;
}
