import { z } from 'zod';

export const roleSchema = z.enum(['caregiver', 'coordinator']);
export type Role = z.infer<typeof roleSchema>;

/** The language the phone app is shown in. */
export const appLanguageSchema = z.enum(['en', 'ta', 'hi']);
export type AppLanguage = z.infer<typeof appLanguageSchema>;

/** The language a caregiver speaks in voice notes. Kept separate from the app language. */
export const spokenLanguageSchema = z.enum(['ta-IN', 'hi-IN', 'es-US', 'tl-PH', 'en-US']);
export type SpokenLanguage = z.infer<typeof spokenLanguageSchema>;

export const serviceTypeSchema = z.enum(['personal_care', 'companion_care', 'meal_help']);
export type ServiceType = z.infer<typeof serviceTypeSchema>;

export const visitStatusSchema = z.enum([
  'scheduled',
  'in_progress',
  'late',
  'missed',
  'done',
  'exception',
]);
export type VisitStatus = z.infer<typeof visitStatusSchema>;

/** Why a caregiver checked in or out late or away from the client's home. */
export const reasonCodeSchema = z.enum([
  'client_elsewhere',
  'gps_wrong',
  'address_wrong',
  'transport_delay',
  'previous_visit_ran_over',
  'other',
]);
export type ReasonCode = z.infer<typeof reasonCodeSchema>;

export const exceptionTypeSchema = z.enum([
  'outside_fence',
  'late_check_in',
  'weak_gps',
  'missing_check_out',
]);
export type ExceptionType = z.infer<typeof exceptionTypeSchema>;

export const concernTypeSchema = z.enum(['pain', 'fall', 'confusion', 'eating_less', 'other']);
export type ConcernType = z.infer<typeof concernTypeSchema>;
