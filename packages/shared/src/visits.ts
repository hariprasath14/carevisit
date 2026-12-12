import { z } from 'zod';
import { serviceTypeSchema, visitStatusSchema } from './enums';

/** Query of every "visits on one day" request. Leave the date out for today. */
export const visitDaySchema = z.object({ date: z.iso.date().optional() });

/** One visit in a list. */
export const visitSummarySchema = z.object({
  id: z.uuid(),
  client: z.object({ id: z.uuid(), name: z.string(), address: z.string() }),
  caregiver: z.object({ id: z.uuid(), name: z.string() }),
  serviceType: serviceTypeSchema,
  scheduledStart: z.iso.datetime(),
  scheduledEnd: z.iso.datetime(),
  status: visitStatusSchema,
});
export type VisitSummary = z.infer<typeof visitSummarySchema>;

/** One task on a visit's list. */
export const visitTaskSchema = z.object({
  id: z.uuid(),
  key: z.string(),
  label: z.string(),
  done: z.boolean(),
});
export type VisitTask = z.infer<typeof visitTaskSchema>;

/** Response of GET /visits/:id. */
export const visitDetailSchema = visitSummarySchema.extend({
  client: visitSummarySchema.shape.client.extend({
    lat: z.number(),
    lng: z.number(),
    /** A check-in counts within this distance of the door. The server decides. */
    fenceRadiusM: z.number(),
    /** What to know before knocking, in the office's own words. */
    goodToKnow: z.string().nullable(),
  }),
  checkedInAt: z.iso.datetime().nullable(),
  checkedOutAt: z.iso.datetime().nullable(),
  /** True when the caregiver had to tell the office why, at check-in or check-out. */
  reasonSent: z.boolean(),
  tasks: visitTaskSchema.array(),
});
export type VisitDetail = z.infer<typeof visitDetailSchema>;

/** Body of PATCH /visits/:id/tasks/:taskId. The response is the saved task. */
export const updateTaskSchema = z.object({ done: z.boolean() });

/** Response of GET /caregiver/visits and GET /board. */
export const visitListSchema = z.object({ date: z.iso.date(), visits: visitSummarySchema.array() });
export type VisitList = z.infer<typeof visitListSchema>;
