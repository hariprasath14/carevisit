import { z } from 'zod';
import { noteFieldsSchema } from './care';
import { concernTypeSchema, spokenLanguageSchema } from './enums';

/** The phone stops a recording by itself after this long. */
export const MAX_NOTE_SECONDS = 60;
/** More than a minute of speech needs. The API refuses anything larger. */
export const MAX_NOTE_BYTES = 2_000_000;

/** A recording as the phone sends it: an m4a file, or webm from a browser. */
export interface Recording {
  bytes: ArrayBuffer;
  type: 'audio/mp4' | 'audio/webm';
}

/** A worry the AI found in a note. It reaches the office only after the caregiver confirms. */
export const suggestedConcernSchema = z.object({
  type: concernTypeSchema,
  /** Short English title, such as "Pain in the left leg". */
  summary: z.string().min(1),
  /** The caregiver's own words, exactly as they were heard. */
  quote: z.string().min(1),
  /** The part of the note that says it, to highlight. Null when it could not be found there. */
  noteText: z.string().nullable(),
});
export type SuggestedConcern = z.infer<typeof suggestedConcernSchema>;

/** waiting → working → ready or failed. */
export const noteProgressSchema = z.enum(['waiting', 'working', 'ready', 'failed']);
export type NoteProgress = z.infer<typeof noteProgressSchema>;

/** Why a recording did not become a note: no words were heard, or a service did not answer. */
export const noteProblemSchema = z.enum(['no_speech', 'service']);
export type NoteProblem = z.infer<typeof noteProblemSchema>;

/** The caregiver's note about a visit. A draft until they confirm it. */
export const visitNoteSchema = z.object({
  id: z.uuid(),
  language: spokenLanguageSchema,
  progress: noteProgressSchema,
  problem: noteProblemSchema.nullable(),
  confirmed: z.boolean(),
  transcript: z.string().nullable(),
  fields: noteFieldsSchema,
  englishNote: z.string().nullable(),
  localNote: z.string().nullable(),
  concerns: suggestedConcernSchema.array(),
});
export type VisitNote = z.infer<typeof visitNoteSchema>;

/** Response of GET /visits/:id/note, sending a recording, and trying one again. */
export const visitNoteResponseSchema = z.object({ note: visitNoteSchema.nullable() });
