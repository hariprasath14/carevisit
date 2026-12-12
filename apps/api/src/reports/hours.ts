import { hoursText, sumHours, type HoursReport, type ReportFilter } from '@carevisit/shared';
import type { SignedInUser } from '../auth/users';
import type { Db } from '../db';
import { toCsv } from './csv';
import { findReportVisits, toCaregiver, toClient } from './visits';

/** Planned and worked hours, visit by visit, for each caregiver. Only visits that are over. */
export async function getHours(
  db: Db,
  user: SignedInUser,
  filter: ReportFilter,
  now = new Date(),
): Promise<HoursReport> {
  const people = new Map<string, HoursReport['caregivers'][number]>();
  for (const visit of await findReportVisits(db, user, filter, now)) {
    const { row, outcome, date, plannedMinutes, minutes } = visit;
    if (!outcome || outcome === 'under_way') continue;
    const person = people.get(row.caregiverId) ?? { caregiver: toCaregiver(row), visits: [] };
    people.set(row.caregiverId, person);
    person.visits.push({
      visitId: row.id,
      date,
      client: toClient(row),
      plannedStart: row.scheduledStart.toISOString(),
      plannedEnd: row.scheduledEnd.toISOString(),
      start: row.checkedInAt?.toISOString() ?? null,
      end: row.checkedOutAt?.toISOString() ?? null,
      plannedMinutes,
      minutes,
    });
  }
  return {
    from: filter.from,
    to: filter.to,
    caregivers: [...people.values()].sort((a, b) =>
      a.caregiver.name.localeCompare(b.caregiver.name),
    ),
  };
}

/** One row for each day somebody worked. Payroll programs want the hours as a decimal. */
export function hoursCsv({ caregivers }: HoursReport): string {
  return toCsv(
    [
      'caregiver_id',
      'caregiver_name',
      'date',
      'time_planned',
      'time_worked',
      'minutes',
      'hours_decimal',
      'visits_waiting_for_review',
    ],
    caregivers.flatMap(({ caregiver, visits }) =>
      [...new Set(visits.map(({ date }) => date))].map((date) => {
        const { planned, worked, toReview } = sumHours(visits.filter((one) => one.date === date));
        return [
          caregiver.id,
          caregiver.name,
          date,
          hoursText(planned),
          hoursText(worked),
          worked,
          Math.round((worked / 60) * 100) / 100,
          toReview,
        ];
      }),
    ),
  );
}
