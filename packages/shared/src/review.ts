import { z } from 'zod';
import { exceptionTypeSchema } from './enums';
import { visitDetailSchema } from './visits';

const DAY = 86_400_000;

/** Response of GET /review: everything the office still has to look at, on any day. */
export const reviewQueueSchema = z.object({
  /** Visits with an open problem, oldest first. */
  visits: visitDetailSchema.array(),
  /** Visits whose note has concerns that nobody has seen, newest note first. */
  concerns: visitDetailSchema.array(),
});
export type ReviewQueue = z.infer<typeof reviewQueueSchema>;

/** Body of POST /visits/:id/approve. It settles every open problem of the visit at once. */
export const approveVisitSchema = z.object({
  reason: z.string().trim().min(1).max(300),
  /** The problems the office was looking at. If there are others by now, nothing is saved. */
  problems: exceptionTypeSchema.array().min(1),
  /** Only sent when the office corrects a time. */
  checkedInAt: z.iso.datetime().optional(),
  checkedOutAt: z.iso.datetime().optional(),
});
export type ApproveVisit = z.infer<typeof approveVisitSchema>;

interface CorrectedTimes {
  scheduledStart: Date;
  checkedInAt: Date;
  checkedOutAt: Date | null;
}

/** What is wrong with times typed by the office, or null. The server has the last word. */
export function timesProblem(
  { scheduledStart, checkedInAt, checkedOutAt }: CorrectedTimes,
  now: Date,
): 'future' | 'order' | 'far' | null {
  if (checkedInAt > now || (checkedOutAt && checkedOutAt > now)) return 'future';
  if (checkedOutAt && checkedOutAt <= checkedInAt) return 'order';
  return Math.abs(checkedInAt.getTime() - scheduledStart.getTime()) > DAY ? 'far' : null;
}

/** The times of a visit, as kept in the history when the office approves it. */
export const visitTimesSchema = z.object({
  checkedInAt: z.iso.datetime().nullable(),
  checkedOutAt: z.iso.datetime().nullable(),
});

/** Response of GET /visits/:id/audit: what happened and who changed what, oldest first. */
export const visitHistorySchema = z.object({
  entries: z
    .discriminatedUnion('type', [
      z.object({
        type: z.enum(['check_in', 'check_out']),
        at: z.iso.datetime(),
        by: z.string(),
        distanceM: z.number(),
      }),
      z.object({ type: z.literal('note'), at: z.iso.datetime(), by: z.string() }),
      z.object({
        type: z.literal('concerns_seen'),
        at: z.iso.datetime(),
        by: z.string(),
        concerns: z.string().array(),
        nextStep: z.string().nullable(),
      }),
      z.object({
        type: z.literal('approved'),
        at: z.iso.datetime(),
        by: z.string(),
        reason: z.string(),
        before: visitTimesSchema,
        after: visitTimesSchema,
      }),
    ])
    .array(),
});
export type VisitHistory = z.infer<typeof visitHistorySchema>;
export type HistoryEntry = VisitHistory['entries'][number];
