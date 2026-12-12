import { z } from 'zod';
import { reasonCodeSchema } from './enums';
import { visitDetailSchema } from './visits';

const MINUTE = 60_000;
/** Check-in opens this long before the planned start, and closes at the planned end. */
export const CHECK_IN_EARLY_MIN = 60;

type PlannedTimes = Record<'scheduledStart' | 'scheduledEnd', Date | string>;

export const checkInOpensAt = (visit: Pick<PlannedTimes, 'scheduledStart'>): Date =>
  new Date(new Date(visit.scheduledStart).getTime() - CHECK_IN_EARLY_MIN * MINUTE);

/** Whether a visit can be checked in to. The server decides; the phone uses it to show the button. */
export function checkInWindow(visit: PlannedTimes, now: Date): 'early' | 'open' | 'closed' {
  if (now < checkInOpensAt(visit)) return 'early';
  return now > new Date(visit.scheduledEnd) ? 'closed' : 'open';
}

/**
 * Body of POST /visits/:id/check-in and /check-out. The phone sends what it measured.
 * The server works out the distance and whether a reason is needed.
 */
export const checkSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  accuracyM: z.number().nonnegative(),
  deviceTime: z.iso.datetime({ offset: true }),
  reasonCode: reasonCodeSchema.optional(),
  reasonComment: z.string().trim().max(300).optional(),
});
export type CheckInput = z.infer<typeof checkSchema>;

/** Response of a check-in or check-out that was saved. */
export const checkResultSchema = z.object({
  event: z.object({
    distanceM: z.number(),
    insideFence: z.boolean(),
    serverTime: z.iso.datetime(),
  }),
  visit: visitDetailSchema,
});
export type CheckResult = z.infer<typeof checkResultSchema>;

/** Extra fields of the 422 answer when the caregiver must say why first. Nothing is saved yet. */
export const reasonNeededSchema = z.object({
  reasonRequired: z.literal(true),
  distanceM: z.number(),
  insideFence: z.boolean(),
  /** Null when the caregiver is on time, or is checking out. */
  minutesLate: z.number().nullable(),
});
export type ReasonNeeded = z.infer<typeof reasonNeededSchema>;
