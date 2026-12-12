import { z } from 'zod';
import { concernTypeSchema, type SpokenLanguage } from '@carevisit/shared';

/** Turns a recording into text, in the language it was spoken. Empty when no words were heard. */
export interface Transcriber {
  name: string;
  transcribe: (audio: Buffer, fileName: string, language: SpokenLanguage) => Promise<string>;
}

/** What else the writer should know. */
export interface WriterHints {
  /** English the caregiver typed. It is right, even where the transcript was misheard. */
  english?: string;
  /** What was wrong with the last answer, when this is the second try. */
  mistake?: string;
}

/** Turns that text into a filled-in note. */
export interface NoteWriter {
  name: string;
  write: (transcript: string, language: SpokenLanguage, hints?: WriterHints) => Promise<unknown>;
}

const said = z.string().nullable().describe('In English, a few words. Null if not mentioned.');

/**
 * The form the AI fills in. Every field must be there; null means "not mentioned".
 * The AI writes in this order: the whole note first, then the rest from that.
 */
export const writtenNoteSchema = z.strictObject({
  englishNote: z.string(),
  localNote: z.string(),
  meals: said,
  mobility: said,
  bathing: said,
  mood: said,
  medicines_seen_taken: said,
  pain: said,
  concerns: z.array(
    z.strictObject({
      type: concernTypeSchema,
      summary: z.string().describe('In English, a few words.'),
      quote: z.string(),
      noteText: z.string(),
      englishText: z.string(),
    }),
  ),
});
export type WrittenNote = z.infer<typeof writtenNoteSchema>;
