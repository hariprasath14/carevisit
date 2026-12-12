import { z } from 'zod';
import {
  exceptionTypeSchema,
  reasonCodeSchema,
  serviceTypeSchema,
  visitStatusSchema,
} from './enums';
import { officeNoteSchema } from './notes';

/** Query of every "visits on one day" request. Leave the date out for today. */
export const visitDaySchema = z.object({ date: z.iso.date().optional() });

/** Which picture the API keeps of this person. See `photoUrl` in the API client. */
const photo = z.string().nullable();

/** One visit in a list. */
export const visitSummarySchema = z.object({
  id: z.uuid(),
  client: z.object({ id: z.uuid(), name: z.string(), address: z.string(), photo }),
  caregiver: z.object({ id: z.uuid(), name: z.string() }),
  serviceType: serviceTypeSchema,
  scheduledStart: z.iso.datetime(),
  scheduledEnd: z.iso.datetime(),
  status: visitStatusSchema,
});
export type VisitSummary = z.infer<typeof visitSummarySchema>;

/** One visit on the office's board. */
export const boardVisitSchema = visitSummarySchema.extend({
  client: visitSummarySchema.shape.client.extend({ lat: z.number(), lng: z.number() }),
  caregiver: visitSummarySchema.shape.caregiver.extend({
    phone: z.string(),
    photo,
  }),
  checkedInAt: z.iso.datetime().nullable(),
  checkedOutAt: z.iso.datetime().nullable(),
  /** What the office still has to look at. */
  problems: exceptionTypeSchema.array(),
});
export type BoardVisit = z.infer<typeof boardVisitSchema>;

/** One task on a visit's list. */
export const visitTaskSchema = z.object({
  id: z.uuid(),
  key: z.string(),
  label: z.string(),
  done: z.boolean(),
});
export type VisitTask = z.infer<typeof visitTaskSchema>;

/** What was measured at a check-in or check-out, and why if the caregiver had to say. */
export const visitCheckSchema = z.object({
  type: z.enum(['check_in', 'check_out']),
  /** When and where the server recorded it. The office may have corrected the visit's times since. */
  at: z.iso.datetime(),
  lat: z.number(),
  lng: z.number(),
  distanceM: z.number(),
  insideFence: z.boolean(),
  accuracyM: z.number(),
  reasonCode: reasonCodeSchema.nullable(),
  reasonComment: z.string().nullable(),
});
export type VisitCheck = z.infer<typeof visitCheckSchema>;

/** Response of GET /visits/:id. */
export const visitDetailSchema = boardVisitSchema.extend({
  client: boardVisitSchema.shape.client.extend({
    /** A check-in counts within this distance of the door. The server decides. */
    fenceRadiusM: z.number(),
    /** What to know before knocking, in the office's own words. */
    goodToKnow: z.string().nullable(),
  }),
  /** True when the caregiver had to tell the office why, at check-in or check-out. */
  reasonSent: z.boolean(),
  checks: visitCheckSchema.array(),
  tasks: visitTaskSchema.array(),
  /** Null when there is no note. */
  note: officeNoteSchema.nullable(),
});
export type VisitDetail = z.infer<typeof visitDetailSchema>;

/** Body of PATCH /visits/:id/tasks/:taskId. The response is the saved task. */
export const updateTaskSchema = z.object({ done: z.boolean() });

/** Response of GET /caregiver/visits. */
export const visitListSchema = z.object({ date: z.iso.date(), visits: visitSummarySchema.array() });
export type VisitList = z.infer<typeof visitListSchema>;

/** Response of GET /board. */
export const boardSchema = z.object({ date: z.iso.date(), visits: boardVisitSchema.array() });
export type Board = z.infer<typeof boardSchema>;
