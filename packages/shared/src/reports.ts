import { z } from 'zod';
import { exceptionTypeSchema, serviceTypeSchema, visitStatusSchema } from './enums';
import { confirmedNoteSchema } from './notes';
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

/** Query of every report. Leave a person out for everybody. */
export const reportFilterSchema = periodSchema.safeExtend({
  clientId: z.uuid().optional(),
  caregiverId: z.uuid().optional(),
});
export type ReportFilter = z.infer<typeof reportFilterSchema>;

const clientSchema = visitSummarySchema.shape.client;
const caregiverSchema = boardVisitSchema.shape.caregiver.omit({ phone: true });

/** Response of GET /people: everybody in the agency, to choose from. */
export const peopleSchema = z.object({
  clients: clientSchema.array(),
  caregivers: caregiverSchema.array(),
});
export type People = z.infer<typeof peopleSchema>;

/** What can go wrong at a visit. */
export const visitIssueSchema = z.enum(['missed', ...exceptionTypeSchema.options]);
export type VisitIssue = z.infer<typeof visitIssueSchema>;

/** How far from the door the caregiver was, if the check-in or check-out was outside the fence. */
const awayM = z.number().nullable();

/** One visit in a list of many days. */
export const listedVisitSchema = boardVisitSchema.extend({
  /** Everything that went wrong, also what the office has already settled. */
  issues: visitIssueSchema.array(),
  checkIn: z.object({ distanceM: z.number(), insideFence: z.boolean() }).nullable(),
  awayM,
  /** True when the office changed a time. */
  isCorrected: z.boolean(),
});
export type ListedVisit = z.infer<typeof listedVisitSchema>;

/** Response of GET /visits. */
export const visitsBetweenSchema = z.object({
  from: z.iso.date(),
  to: z.iso.date(),
  visits: listedVisitSchema.array(),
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
  client: clientSchema,
  caregiver: caregiverSchema,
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

/** A visit that has no record yet, because the office still has to look at it. */
export const heldVisitSchema = visitRecordSchema
  .omit({ end: true, plannedEnd: true, checkOut: true, correction: true })
  .extend({
    end: z.iso.datetime().nullable(),
    problems: exceptionTypeSchema.array(),
    awayM,
  });
export type HeldVisit = z.infer<typeof heldVisitSchema>;

/** Response of GET /records. */
export const visitRecordsSchema = z.object({
  from: z.iso.date(),
  to: z.iso.date(),
  records: visitRecordSchema.array(),
  held: heldVisitSchema.array(),
});
export type VisitRecords = z.infer<typeof visitRecordsSchema>;

/** Response of GET /hours. */
export const hoursReportSchema = z.object({
  from: z.iso.date(),
  to: z.iso.date(),
  /** Only caregivers with a visit that is over. */
  caregivers: z
    .object({
      caregiver: caregiverSchema,
      visits: z
        .object({
          visitId: z.uuid(),
          date: z.iso.date(),
          client: clientSchema,
          plannedStart: z.iso.datetime(),
          plannedEnd: z.iso.datetime(),
          start: z.iso.datetime().nullable(),
          end: z.iso.datetime().nullable(),
          plannedMinutes: z.number(),
          /** 0 for a missed visit. Null until the office has looked at it. */
          minutes: z.number().nullable(),
        })
        .array(),
    })
    .array(),
});
export type HoursReport = z.infer<typeof hoursReportSchema>;
export type WorkedVisit = HoursReport['caregivers'][number]['visits'][number];

/** Adds up visits. Planned and worked leave out the same ones: those waiting for a review. */
export function sumHours(visits: WorkedVisit[]): {
  planned: number;
  worked: number;
  toReview: number;
} {
  const counted = visits.filter(({ minutes }) => minutes !== null);
  return {
    planned: counted.reduce((sum, { plannedMinutes }) => sum + plannedMinutes, 0),
    worked: counted.reduce((sum, { minutes }) => sum + (minutes ?? 0), 0),
    toReview: visits.length - counted.length,
  };
}

const visitTotalsSchema = z.object({
  /** Visits that should have started by now. */
  planned: z.number(),
  happened: z.number(),
});

/** Response of GET /overview. */
export const overviewSchema = z.object({
  from: z.iso.date(),
  to: z.iso.date(),
  totals: visitTotalsSchema.extend({ toReview: z.number() }),
  /** The same weekdays one week earlier, or more weeks for a longer period. */
  before: visitTotalsSchema,
  /** One for each hour of a single day, or one for each day. */
  bars: z
    .object({
      date: z.iso.date(),
      hour: z.number().nullable(),
      onTime: z.number(),
      late: z.number(),
      missed: z.number(),
    })
    .array(),
  issues: z
    .object({
      type: visitIssueSchema,
      count: z.number(),
      before: z.number(),
      toReview: z.number(),
    })
    .array(),
  /** Clients who got less care than planned, the most first. */
  shortOfCare: z
    .object({
      client: clientSchema,
      plannedMinutes: z.number(),
      minutes: z.number(),
      missed: z.number(),
      /** The day of a visit that ended early, if there was one. */
      shortOn: z.iso.date().nullable(),
    })
    .array(),
  /** Caregivers who started late, the most often first. */
  lateCaregivers: z
    .object({ caregiver: caregiverSchema, onTime: z.number(), visits: z.number() })
    .array(),
  /** The latest starts. */
  lateStarts: z
    .object({
      visitId: z.uuid(),
      caregiver: caregiverSchema,
      client: clientSchema,
      plannedStart: z.iso.datetime(),
      plannedEnd: z.iso.datetime(),
      minutesLate: z.number(),
    })
    .array(),
});
export type Overview = z.infer<typeof overviewSchema>;

/** Query of GET /clients/:id and GET /caregivers/:id: any day of the week to show. */
export const weekSchema = z.object({ week: z.iso.date() });

const storySchema = z.object({
  /** Seven days, Monday first. The status that matters most, or null without a visit. */
  days: z.object({ date: z.iso.date(), status: visitStatusSchema.nullable() }).array(),
  plannedMinutes: z.number(),
  minutes: z.number(),
  last4Weeks: visitTotalsSchema.extend({ onTime: z.number() }),
  next: visitSummarySchema
    .pick({ id: true, client: true, caregiver: true, scheduledStart: true, scheduledEnd: true })
    .nullable(),
});

/** Response of GET /clients/:id. */
export const clientStorySchema = storySchema.extend({
  client: clientSchema.extend({ goodToKnow: z.string().nullable() }),
  /** Who visited in the last four weeks, the most often first. */
  caregivers: z.object({ caregiver: caregiverSchema, visits: z.number() }).array(),
  /** The newest saved notes. */
  notes: z.object({ visitId: z.uuid(), date: z.iso.date(), note: confirmedNoteSchema }).array(),
});
export type ClientStory = z.infer<typeof clientStorySchema>;

/** Response of GET /caregivers/:id. */
export const caregiverStorySchema = storySchema.extend({
  caregiver: boardVisitSchema.shape.caregiver,
  clients: z.object({ client: clientSchema, visits: z.number() }).array(),
});
export type CaregiverStory = z.infer<typeof caregiverStorySchema>;

/** Query of GET /exports/evv. */
export const fileFormatSchema = z.enum(['csv', 'json']);
export type FileFormat = z.infer<typeof fileFormatSchema>;
export const exportSchema = reportFilterSchema.safeExtend({ format: fileFormatSchema });

export const recordsFileName = ({ from, to }: Period, format: FileFormat): string =>
  `visit-records-${from}-to-${to}.${format}`;

export const hoursFileName = ({ from, to }: Period): string => `hours-${from}-to-${to}.csv`;

/** Whole minutes between two times. Leaves out the seconds, so it matches the clock times people see. */
export const minutesWorked = (start: Date, end: Date): number =>
  Math.floor(end.getTime() / 60_000) - Math.floor(start.getTime() / 60_000);

/** "5h 05m", or "45m" under an hour. */
export function hoursText(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}m`;
}
