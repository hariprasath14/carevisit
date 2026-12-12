import {
  todayIn,
  type ConfirmedNote,
  type NoteFields,
  type SpokenLanguage,
} from '@carevisit/shared';
import { dayShort, timeIn } from './board';

export const languageNames: Record<SpokenLanguage, string> = {
  'ta-IN': 'Tamil',
  'hi-IN': 'Hindi',
  'es-US': 'Spanish',
  'tl-PH': 'Tagalog',
  'en-US': 'English',
};

/** In the order they are shown. */
const fieldNames: Record<keyof NoteFields, string> = {
  meals: 'Meals',
  mobility: 'Moving',
  bathing: 'Bathing',
  mood: 'Mood',
  medicines_seen_taken: 'Medicine',
  pain: 'Pain',
};

const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

export interface NoteFact {
  name: string;
  value: string;
}

/** Several concerns as one sentence: "Ate very little, confused about the day". */
export const concernsText = (summaries: string[]): string =>
  capital(summaries.map((text) => text.charAt(0).toLowerCase() + text.slice(1)).join(', '));

/** What was mentioned in the note. */
export function saidFacts({ fields }: ConfirmedNote): NoteFact[] {
  return Object.entries(fieldNames)
    .map(([key, name]) => ({ name, value: capital(fields[key as keyof NoteFields] ?? '') }))
    .filter(({ value }) => value !== '');
}

/** What to flag first, then what was mentioned in the note. */
export function noteFacts(note: ConfirmedNote): NoteFact[] {
  const flagged = concernsText(note.concerns.map(({ summary }) => summary));
  const said = saidFacts(note);
  return flagged ? [{ name: 'Flagged', value: flagged }, ...said] : said;
}

/** "today at 9:14 am", or "12 Dec at 9:14 am". */
export function whenSaved(timeZone: string, savedAt: string, now: number): string {
  const time = new Date(savedAt);
  const day = todayIn(timeZone, time);
  const isToday = day === todayIn(timeZone, new Date(now));
  return `${isToday ? 'today' : dayShort(day)} at ${timeIn(timeZone, time)}`;
}

/** Seconds as "0:07". */
export function playTime(seconds: number): string {
  const whole = Math.round(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}
