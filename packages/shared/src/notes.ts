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
  /** The same for the English note. */
  englishText: z.string().nullable().default(null),
  /** True when the caregiver said it is not right. The office is not told about it. */
  leftOut: z.boolean().default(false),
});
export type SuggestedConcern = z.infer<typeof suggestedConcernSchema>;

/** Several concerns as one title: "Ate very little, confused about the day". */
export function concernsText(summaries: string[]): string {
  const text = summaries.map((one) => one.charAt(0).toLowerCase() + one.slice(1)).join(', ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export interface NotePart {
  text: string;
  isWorry: boolean;
}

/** Cuts a note around the sentences that are a worry, so each app can highlight them. */
export function cutNote(note: string, worries: (string | null)[]): NotePart[] {
  const found = worries
    .flatMap((text) => (text ? [{ text, at: note.indexOf(text) }] : []))
    .filter(({ at }) => at >= 0)
    .sort((a, b) => a.at - b.at);
  const parts: NotePart[] = [];
  let end = 0;
  for (const { text, at } of found) {
    // Two worries can be in the same sentence.
    if (at < end) continue;
    if (at > end) parts.push({ text: note.slice(end, at), isWorry: false });
    end = at + text.length;
    parts.push({ text, isWorry: true });
  }
  if (end < note.length) parts.push({ text: note.slice(end), isWorry: false });
  return parts;
}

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
  /** Null while it is a draft. A confirmed note cannot be changed. */
  confirmedAt: z.iso.datetime().nullable(),
  /** Goes up with every change. Sent back, so nobody can save a version they have not seen. */
  revision: z.number().int(),
  transcript: z.string().nullable(),
  fields: noteFieldsSchema,
  englishNote: z.string().nullable(),
  localNote: z.string().nullable(),
  concerns: suggestedConcernSchema.array(),
});
export type VisitNote = z.infer<typeof visitNoteSchema>;

/** Response of every caregiver request about a note. */
export const visitNoteResponseSchema = z.object({ note: visitNoteSchema.nullable() });

/** Far more than anyone says in a minute. */
const MAX_NOTE_LETTERS = 4000;
const noteText = z.string().trim().min(1).max(MAX_NOTE_LETTERS);
const revision = z.number().int().nonnegative();

/**
 * Body of PATCH /notes/:id. New words in the caregiver's language get a new English note. New
 * English is kept as typed. Either way there is a new look for worries.
 */
export const changeNoteSchema = z.union([
  z.strictObject({ revision, localNote: noteText }),
  z.strictObject({ revision, englishNote: noteText }),
]);
export type ChangeNote = z.infer<typeof changeNoteSchema>;

/** Body of POST /notes/:id/confirm. */
export const confirmNoteSchema = z.object({
  revision,
  /** The places in `concerns` of the worries that are not right. */
  leaveOut: z.number().int().nonnegative().array(),
});
export type ConfirmNote = z.infer<typeof confirmNoteSchema>;

/** Body of POST /notes/:id/seen. It marks every concern of the note as seen at once. */
export const seeConcernsSchema = z.object({
  /** What the office will do about it. Not everything needs a next step. */
  nextStep: z.string().trim().min(1).max(300).nullable(),
});
export type SeeConcerns = z.infer<typeof seeConcernsSchema>;

/** A note the caregiver has saved. */
export const confirmedNoteSchema = z.object({
  status: z.literal('confirmed'),
  id: z.uuid(),
  language: spokenLanguageSchema,
  englishNote: z.string(),
  fields: noteFieldsSchema,
  concerns: suggestedConcernSchema.pick({ type: true, summary: true, englishText: true }).array(),
  /** True until somebody in the office marks the concerns as seen. */
  hasNewConcerns: z.boolean(),
  /** What was heard in the recording. */
  transcript: z.string(),
  /** The caregiver's own words, if they changed them afterwards. */
  changedNote: z.string().nullable(),
  hasRecording: z.boolean(),
  confirmedBy: z.string(),
  confirmedAt: z.iso.datetime(),
});

/** A visit's note as the office sees it. A draft shows only that there is one. */
export const officeNoteSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('draft') }),
  confirmedNoteSchema,
]);
export type OfficeNote = z.infer<typeof officeNoteSchema>;
export type ConfirmedNote = z.infer<typeof confirmedNoteSchema>;
