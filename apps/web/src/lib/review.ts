import {
  todayIn,
  type ConfirmedNote,
  type ExceptionType,
  type HistoryEntry,
  type ReviewQueue,
  type VisitCheck,
  type VisitDetail,
} from '@carevisit/shared';
import { dayShort, distanceText, firstName, timeIn } from './board';
import { concernsText } from './note';

const MINUTE = 60_000;

/** The check that was made away from the client's home. */
const farCheck = (visit: VisitDetail): VisitCheck | undefined =>
  visit.checks.find(({ insideFence }) => !insideFence);

const weakestCheck = (visit: VisitDetail): VisitCheck | undefined =>
  [...visit.checks].sort((a, b) => b.accuracyM - a.accuracyM)[0];

/** The check to show on a map, when the problem is a place. */
export function checkToShow(visit: VisitDetail, problem: ExceptionType): VisitCheck | undefined {
  if (problem === 'outside_fence') return farCheck(visit);
  return problem === 'weak_gps' ? weakestCheck(visit) : undefined;
}

/** The problems of a visit, the most important first. */
export function problemsInOrder({ problems, checkedOutAt }: VisitDetail): ExceptionType[] {
  const order: ExceptionType[] = checkedOutAt
    ? ['outside_fence', 'late_check_in', 'missing_check_out', 'weak_gps']
    : ['missing_check_out', 'outside_fence', 'late_check_in', 'weak_gps'];
  return order.filter((type) => problems.includes(type));
}

/** "27 min", or "5 h" from two hours up. */
function between(planned: string, actual: string | null): string {
  const minutes = Math.floor((Date.parse(actual ?? planned) - Date.parse(planned)) / MINUTE);
  return minutes < 120 ? `${minutes} min` : `${Math.floor(minutes / 60)} h`;
}
const lateIn = (visit: VisitDetail) => between(visit.scheduledStart, visit.checkedInAt);
const lateOut = (visit: VisitDetail) => between(visit.scheduledEnd, visit.checkedOutAt);

/** One problem in a few words, for the list. */
export function problemLine(type: ExceptionType, visit: VisitDetail): string {
  switch (type) {
    case 'outside_fence':
      return `${distanceText(farCheck(visit)?.distanceM ?? 0)} from the door`;
    case 'late_check_in':
      return `Checked in ${lateIn(visit)} late`;
    case 'missing_check_out':
      return visit.checkedOutAt ? `Checked out ${lateOut(visit)} late` : 'Never checked out';
    case 'weak_gps':
      return `GPS right to within ${distanceText(weakestCheck(visit)?.accuracyM ?? 0)}`;
  }
}

/** One problem as a sentence. */
export function problemTitle(type: ExceptionType, visit: VisitDetail): string {
  const who = firstName(visit.caregiver.name);
  const client = firstName(visit.client.name);
  switch (type) {
    case 'outside_fence': {
      const did = farCheck(visit)?.type === 'check_out' ? 'out' : 'in';
      return `${who} checked ${did} away from ${client}’s home`;
    }
    case 'late_check_in':
      return `${who} reached ${client} ${lateIn(visit)} late`;
    case 'missing_check_out':
      return visit.checkedOutAt
        ? `${who} checked out from ${client}’s ${lateOut(visit)} late`
        : `${who} never checked out from ${client}’s`;
    case 'weak_gps':
      return `The GPS was weak when ${who} was at ${client}’s`;
  }
}

/** Common reasons, so the office does not have to type them. */
export function quickReasons(type: ExceptionType, visit: VisitDetail): string[] {
  switch (type) {
    case 'outside_fence':
      return ['Family confirmed by phone', 'Planned change of place'];
    case 'late_check_in':
      return ['Client was told', 'Traffic or transport delay'];
    case 'missing_check_out':
      return visit.checkedOutAt
        ? ['Client needed more time', 'Caregiver confirmed by phone']
        : ['Caregiver confirmed by phone', 'Client confirmed the time'];
    case 'weak_gps':
      return ['Client confirmed the visit', 'Caregiver confirmed by phone'];
  }
}

/** One line of a visit's history. */
export function historyText(entry: HistoryEntry, timeZone: string): string {
  if (entry.type === 'note') return `${firstName(entry.by)} saved the note`;
  if (entry.type === 'concerns_seen') {
    const { by, concerns, nextStep } = entry;
    const what = concerns.length === 1 ? 'concern' : 'concerns';
    const text = concernsText(concerns);
    const seen = `${by} saw the ${what}: ${text.charAt(0).toLowerCase()}${text.slice(1)}.`;
    return nextStep ? `${seen} Next step: ${nextStep}` : seen;
  }
  if (entry.type !== 'approved') {
    const did = entry.type === 'check_in' ? 'in' : 'out';
    return `${firstName(entry.by)} checked ${did}, ${distanceText(entry.distanceM)} from the door`;
  }
  const { before, after } = entry;
  const changes = [
    { name: 'Check-in', old: before.checkedInAt, now: after.checkedInAt },
    { name: 'Check-out', old: before.checkedOutAt, now: after.checkedOutAt },
  ].flatMap(({ name, old, now }) => {
    if (!now || now === old) return [];
    const time = (value: string) => timeIn(timeZone, new Date(value));
    return old ? `${name} ${time(old)} changed to ${time(now)}.` : `${name} set to ${time(now)}.`;
  });
  return [`${entry.by} approved the visit.`, ...changes, `Reason: ${entry.reason}`].join(' ');
}

/** A line of the list, with the day in front unless it is today. */
function withDay(text: string, at: string, timeZone: string, now: number): string {
  const day = todayIn(timeZone, new Date(at));
  return day === todayIn(timeZone, new Date(now)) ? text : `${dayShort(day)}: ${text}`;
}

/** A visit's problems in one line. */
export function queueLine(visit: VisitDetail, timeZone: string, now: number): string {
  const lines = problemsInOrder(visit).map((type) => problemLine(type, visit));
  return withDay(lines.join(', '), visit.scheduledStart, timeZone, now);
}

/** A note's concerns in one line. */
export function concernLine(note: ConfirmedNote, timeZone: string, now: number): string {
  const text = concernsText(note.concerns.map(({ summary }) => summary));
  return withDay(text, note.confirmedAt, timeZone, now);
}

/** What the office might do about a concern, so they do not have to type it. */
export const nextSteps = ['Call the family', 'Tell the nurse', 'Watch at the next visit'];

/** Names a concern in the address of the review page. A problem is named by its visit alone. */
export const concernKey = (visitId: string): string => `concern-${visitId}`;

/** How many things are waiting, problems and concerns together. */
export const toReviewCount = ({ visits, concerns }: ReviewQueue): number =>
  visits.length + concerns.length;
