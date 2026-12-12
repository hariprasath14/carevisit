import { hoursText, minutesWorked, todayIn, weekOf, type Timesheets } from '@carevisit/shared';
import type { SignedInUser } from '../auth/users';
import type { Db } from '../db';
import { openProblems, startsBetween, summaryDetails, visitsFor } from '../visits/list';
import { toCsv } from './csv';

/** Everybody's hours in one week. A visit counts on the day it was planned to start. */
export async function getTimesheets(
  db: Db,
  user: SignedInUser,
  week: string,
  now = new Date(),
): Promise<Timesheets> {
  const { agencyId, agency } = user;
  const days = weekOf(week);
  const [from = week] = days;
  const to = days.at(-1) ?? week;
  const [caregivers, visits] = await Promise.all([
    db.caregiver.findMany({
      where: { agencyId },
      select: { id: true, name: true, photo: true },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    }),
    db.visit.findMany({
      where: {
        ...visitsFor(user),
        scheduledStart: await startsBetween(db, { from, to }, agency.timeZone),
        checkedInAt: { not: null },
      },
      include: summaryDetails,
    }),
  ]);

  const sheets = new Map(
    caregivers.map((caregiver) => [
      caregiver.id,
      { caregiver, days: days.map(() => ({ minutes: 0, toReview: 0 })) },
    ]),
  );
  for (const visit of visits) {
    const place = days.indexOf(todayIn(agency.timeZone, visit.scheduledStart));
    const day = sheets.get(visit.caregiverId)?.days[place];
    if (!day) continue;
    if (openProblems(visit, now).length > 0) day.toReview += 1;
    else if (visit.checkedInAt && visit.checkedOutAt) {
      day.minutes += minutesWorked(visit.checkedInAt, visit.checkedOutAt);
    }
  }
  return { days, caregivers: [...sheets.values()] };
}

/** One row for each day somebody worked. Payroll programs want the hours as a decimal. */
export function timesheetsCsv({ days, caregivers }: Timesheets): string {
  return toCsv(
    [
      'caregiver_id',
      'caregiver_name',
      'date',
      'time_worked',
      'minutes',
      'hours_decimal',
      'visits_waiting_for_review',
    ],
    caregivers.flatMap(({ caregiver, days: worked }) =>
      worked.flatMap(({ minutes, toReview }, i) =>
        minutes > 0 || toReview > 0
          ? [
              [
                caregiver.id,
                caregiver.name,
                days[i] ?? null,
                hoursText(minutes),
                minutes,
                Math.round((minutes / 60) * 100) / 100,
                toReview,
              ],
            ]
          : [],
      ),
    ),
  );
}
