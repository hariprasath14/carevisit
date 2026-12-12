import { z } from 'zod';

export const visitStatusSchema = z.enum([
  'scheduled',
  'in_progress',
  'late',
  'missed',
  'done',
  'exception',
]);
export type VisitStatus = z.infer<typeof visitStatusSchema>;

export const roleSchema = z.enum(['caregiver', 'coordinator']);
export type Role = z.infer<typeof roleSchema>;

/** The language the phone app is shown in. */
export const appLanguageSchema = z.enum(['en', 'ta', 'hi']);
export type AppLanguage = z.infer<typeof appLanguageSchema>;

/** The language a caregiver speaks in voice notes. Kept separate from the app language. */
export const spokenLanguageSchema = z.enum(['ta-IN', 'hi-IN', 'es-US', 'tl-PH', 'en-US']);
export type SpokenLanguage = z.infer<typeof spokenLanguageSchema>;
