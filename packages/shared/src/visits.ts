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

/** Response of GET /caregiver/visits and GET /board. */
export const visitListSchema = z.object({ date: z.iso.date(), visits: visitSummarySchema.array() });
export type VisitList = z.infer<typeof visitListSchema>;
