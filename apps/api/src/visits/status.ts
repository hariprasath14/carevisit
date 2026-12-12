import type { VisitStatus } from '@carevisit/shared';

const MINUTE = 60_000;
export const LATE_AFTER_MIN = 10;
export const MISSED_AFTER_MIN = 60;
export const CHECK_OUT_MISSING_AFTER_MIN = 30;

export interface VisitTimes {
  scheduledStart: Date;
  scheduledEnd: Date;
  checkedInAt: Date | null;
  checkedOutAt: Date | null;
  hasOpenException: boolean;
}

/** True when the caregiver checked in but is well past the planned end without checking out. */
export function isCheckOutMissing(visit: Omit<VisitTimes, 'hasOpenException'>, now: Date): boolean {
  if (!visit.checkedInAt || visit.checkedOutAt) return false;
  return (now.getTime() - visit.scheduledEnd.getTime()) / MINUTE > CHECK_OUT_MISSING_AFTER_MIN;
}

/** Works out a visit's status from its times. The only place these rules live. */
export function visitStatus(visit: VisitTimes, now: Date): VisitStatus {
  if (visit.checkedInAt) {
    // An open problem during a visit is shown as a warning, not as a status.
    if (!visit.checkedOutAt) return 'in_progress';
    return visit.hasOpenException ? 'exception' : 'done';
  }
  const minutesPastStart = (now.getTime() - visit.scheduledStart.getTime()) / MINUTE;
  if (minutesPastStart > MISSED_AFTER_MIN || now > visit.scheduledEnd) return 'missed';
  return minutesPastStart > LATE_AFTER_MIN ? 'late' : 'scheduled';
}
