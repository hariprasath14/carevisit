import { z } from 'zod';
import { weekOf } from './dates';
import { serviceTypeSchema } from './enums';
import { boardVisitSchema, visitSummarySchema } from './visits';

const DAY = 86_400_000;

/** The most days one list or file can cover. */
export const MAX_DAYS = 31;

/** How many days there are from one date to another, with both of them. */
export const daysBetween = (from: string, to: string): number =>
  (Date.parse(to) - Date.parse(from)) / DAY + 1;

/** Query of every "visits between two dates" request. Both days are included. */
export const periodSchema = z
  .object({ from: z.iso.date(), to: z.iso.date() })
  .refine(({ from, to }) => {
    const days = daysBetween(from, to);
    return days >= 1 && days <= MAX_DAYS;
  });
export type Period = z.infer<typeof periodSchema>;

/** Response of GET /visits. */
export const visitsBetweenSchema = z.object({
  from: z.iso.date(),
  to: z.iso.date(),
  visits: boardVisitSchema.array(),
  /** Everybody in the agency, to choose from. */
  caregivers: visitSummarySchema.shape.caregiver.array(),
});
export type VisitsBetween = z.infer<typeof visitsBetweenSchema>;

const placeSchema = z.object({
  lat: z.number(),
  lng: z.number(),
  distanceM: z.number(),
  accuracyM: z.number(),
});

/** One finished visit: the six facts a record needs, and how they were measured. */
export const visitRecordSchema = z.object({
  visitId: z.uuid(),
  serviceType: serviceTypeSchema,
  client: visitSummarySchema.shape.client,
  caregiver: boardVisitSchema.shape.caregiver.omit({ phone: true }),
  /** The day the visit was planned to start, where the agency is. */
  date: z.iso.date(),
  start: z.iso.datetime(),
  end: z.iso.datetime(),
  plannedStart: z.iso.datetime(),
  plannedEnd: z.iso.datetime(),
  /** Where the caregiver was. Null when the office filled in the time, so nothing was measured. */
  checkIn: placeSchema.nullable(),
  checkOut: placeSchema.nullable(),
  /** Set when the office changed a time. */
  correction: z.object({ by: z.string(), at: z.iso.datetime(), reason: z.string() }).nullable(),
});
export type VisitRecord = z.infer<typeof visitRecordSchema>;

/** Response of GET /records. */
export const visitRecordsSchema = z.object({
  from: z.iso.date(),
  to: z.iso.date(),
  records: visitRecordSchema.array(),
  /** Visits left out because the office still has to look at them. */
  heldBack: z.number(),
});
export type VisitRecords = z.infer<typeof visitRecordsSchema>;

/** Query of GET /timesheets and its file: any day of the week. */
export const weekSchema = z.object({ week: z.iso.date() });

/** Response of GET /timesheets. */
export const timesheetsSchema = z.object({
  /** Seven days, Monday first. */
  days: z.iso.date().array().length(7),
  caregivers: z
    .object({
      caregiver: visitRecordSchema.shape.caregiver,
      /** One for each day. */
      days: z
        .object({
          minutes: z.number(),
          /** Visits that are not counted, because the office still has to look at them. */
          toReview: z.number(),
        })
        .array()
        .length(7),
    })
    .array(),
});
export type Timesheets = z.infer<typeof timesheetsSchema>;

/** Query of GET /exports/evv. */
export const fileFormatSchema = z.enum(['csv', 'json']);
export type FileFormat = z.infer<typeof fileFormatSchema>;
export const exportSchema = periodSchema.safeExtend({ format: fileFormatSchema });

export const recordsFileName = ({ from, to }: Period, format: FileFormat): string =>
  `visit-records-${from}-to-${to}.${format}`;

export function timesheetsFileName(week: string): string {
  const [monday, , , , , , sunday] = weekOf(week);
  return `timesheets-${monday}-to-${sunday}.csv`;
}

/** Whole minutes worked. Leaves out the seconds, so it matches the clock times people see. */
export const minutesWorked = (start: Date, end: Date): number =>
  Math.floor(end.getTime() / 60_000) - Math.floor(start.getTime() / 60_000);

/** "5h 05m", or "45m" under an hour. */
export function hoursText(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}m`;
}
