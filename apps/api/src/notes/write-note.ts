import {
  noteFieldsSchema,
  type NoteFields,
  type SpokenLanguage,
  type SuggestedConcern,
} from '@carevisit/shared';
import { writtenNoteSchema, type NoteWriter } from './services';

export interface CheckedNote {
  fields: NoteFields;
  concerns: SuggestedConcern[];
  englishNote: string;
  localNote: string;
}

/** The AI's answer could not be used, even after asking twice. Asking again would not help. */
export class BadNoteError extends Error {
  constructor(mistake: string) {
    super(`The AI's note could not be used: ${mistake}`);
    this.name = 'BadNoteError';
  }
}

/** Letters and numbers only, so a comma or a capital does not make the same words differ. */
const plain = (text: string): string =>
  text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim();

/** True when `text` says `words` somewhere, as whole words. */
const says = (text: string, words: string): boolean =>
  plain(words) !== '' && ` ${plain(text)} `.includes(` ${plain(words)} `);

/** The first of these texts that the note really holds, letter by letter. */
const partOf = (note: string, ...texts: (string | null)[]): string | null =>
  texts.find((text) => text && note.includes(text)) ?? null;

/** The office reads English, so these parts may not be in the caregiver's own script. */
const otherScript = /[\p{Script=Tamil}\p{Script=Devanagari}]/u;

/** Checks the shape, and that each worry was really said. Returns the note, or what is wrong. */
export function checkNote(answer: unknown, transcript: string): CheckedNote | string {
  const parsed = writtenNoteSchema.safeParse(answer);
  if (!parsed.success) return 'The answer did not follow the form.';
  const { concerns, englishNote, localNote, ...said } = parsed.data;
  if (!englishNote.trim() || !localNote.trim()) return 'englishNote or localNote was empty.';
  if (concerns.some(({ summary }) => !summary.trim())) return 'A concern had no summary.';
  const forOffice = [...Object.values(said), englishNote, ...concerns.map((c) => c.summary)];
  if (forOffice.some((text) => text && otherScript.test(text))) {
    return 'The fields, every summary and englishNote must be in English.';
  }
  if (!concerns.every(({ quote }) => says(transcript, quote))) {
    return 'A quote was not copied exactly from the text.';
  }
  const mentioned = Object.entries(said).filter(([, value]) => value?.trim());
  return {
    fields: noteFieldsSchema.parse(Object.fromEntries(mentioned)),
    concerns: concerns.map(({ noteText, englishText, ...concern }) => ({
      ...concern,
      noteText: partOf(localNote, noteText),
      englishText: partOf(englishNote, englishText),
      leftOut: false,
    })),
    englishNote: englishNote.trim(),
    localNote: localNote.trim(),
  };
}

/** Puts the caregiver's own changed words back, exactly as they typed them. */
export const withOwnWords = (written: CheckedNote, localNote: string): CheckedNote => ({
  ...written,
  localNote,
  concerns: written.concerns.map((concern) => ({
    ...concern,
    noteText: partOf(localNote, concern.noteText, concern.quote),
  })),
});

/** An English speaker checks the very words the office will read. */
export const withOneNote = (written: CheckedNote): CheckedNote => ({
  ...written,
  englishNote: written.localNote,
  concerns: written.concerns.map((concern) => ({ ...concern, englishText: concern.noteText })),
});

/** Asks the AI for the note, and once more if the first answer cannot be used. */
export async function writeNote(
  writer: NoteWriter,
  transcript: string,
  language: SpokenLanguage,
): Promise<CheckedNote> {
  const first = checkNote(await writer.write(transcript, language), transcript);
  if (typeof first !== 'string') return first;
  const second = checkNote(await writer.write(transcript, language, first), transcript);
  if (typeof second !== 'string') return second;
  throw new BadNoteError(second);
}
