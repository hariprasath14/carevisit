import {
  noteFieldsSchema,
  type NoteFields,
  type SpokenLanguage,
  type SuggestedConcern,
} from '@carevisit/shared';
import { writtenNoteSchema, type NoteWriter, type WriterHints } from './services';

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

/** How many of the words two sentences must share to be called the same. */
const ALIKE = 0.5;

/** The sentence of a note that is most like this text, for when the AI did not copy it exactly. */
function likeliest(note: string, text: string): string | null {
  const words = new Set(plain(text).split(' '));
  let best: { sentence: string; share: number } | null = null;
  for (const part of note.match(/[^.!?।\n]+[.!?।]*/gu) ?? []) {
    const own = new Set(plain(part).split(' '));
    const shared = [...own].filter((word) => words.has(word)).length;
    const share = shared / Math.max(own.size, words.size);
    if (share >= ALIKE && share > (best?.share ?? 0)) best = { sentence: part.trim(), share };
  }
  return best?.sentence ?? null;
}

/** The part of the note that one of these texts is about: the same letters, or nearly. */
function partOf(note: string, ...options: (string | null)[]): string | null {
  const texts = options.flatMap((text) => (text?.trim() ? [text] : []));
  const exact = texts.find((text) => note.includes(text));
  if (exact) return exact;
  for (const text of texts) {
    const found = likeliest(note, text);
    if (found) return found;
  }
  return null;
}

/** The office reads English, so these parts may not be in the caregiver's own script. */
const otherScript = /[\p{Script=Tamil}\p{Script=Devanagari}]/u;

/**
 * Checks the shape, and that each worry was really said. Returns the note, or what is wrong.
 * English the caregiver typed is kept as it is, whatever the AI made of it.
 */
export function checkNote(
  answer: unknown,
  transcript: string,
  typedEnglish?: string,
): CheckedNote | string {
  const parsed = writtenNoteSchema.safeParse(answer);
  if (!parsed.success) return 'The answer did not follow the form.';
  const { concerns, localNote, ...written } = parsed.data;
  const { englishNote: aiEnglish, ...said } = written;
  const englishNote = typedEnglish ?? aiEnglish;
  if (!englishNote.trim() || !localNote.trim()) return 'englishNote or localNote was empty.';
  if (concerns.some(({ summary }) => !summary.trim())) return 'A concern had no summary.';
  const forOffice = [...Object.values(said), aiEnglish, ...concerns.map((c) => c.summary)];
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

/** Puts the caregiver's own words back, exactly as they typed or last saw them. */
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

/**
 * Asks the AI for the note, and once more if the first answer cannot be used.
 * With English the caregiver typed, it only fills in the rest to match.
 */
export async function writeNote(
  writer: NoteWriter,
  transcript: string,
  language: SpokenLanguage,
  typedEnglish?: string,
): Promise<CheckedNote> {
  const hints = typedEnglish === undefined ? {} : { english: typedEnglish };
  const ask = async (more: WriterHints) =>
    checkNote(await writer.write(transcript, language, more), transcript, typedEnglish);
  const first = await ask(hints);
  if (typeof first !== 'string') return first;
  const second = await ask({ ...hints, mistake: first });
  if (typeof second !== 'string') return second;
  throw new BadNoteError(second);
}
