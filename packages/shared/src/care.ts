import { z } from 'zod';

/** One thing to do during a visit, as saved on the client. */
export const careTaskSchema = z.object({ key: z.string().min(1), label: z.string().min(1) });
export type CareTask = z.infer<typeof careTaskSchema>;

/** Facts the AI may pull out of a note. Anything not mentioned is left out. */
export const noteFieldsSchema = z
  .object({
    meals: z.string(),
    mobility: z.string(),
    bathing: z.string(),
    mood: z.string(),
    medicines_seen_taken: z.string(),
    pain: z.string(),
  })
  .partial();
export type NoteFields = z.infer<typeof noteFieldsSchema>;
