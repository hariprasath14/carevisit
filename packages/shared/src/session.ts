import { z } from 'zod';
import { appLanguageSchema, roleSchema, spokenLanguageSchema } from './enums';

/** Body of POST /auth/login. */
export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(1).max(254),
  password: z.string().min(1).max(200),
  /** Stay signed in for 30 days instead of 12 hours. */
  keepSignedIn: z.boolean().default(false),
});
export type Login = z.infer<typeof loginSchema>;
/** What the apps send. The API fills in anything left out. */
export type LoginInput = z.input<typeof loginSchema>;

/** Response of GET /auth/options. */
export const signInOptionsSchema = z.object({
  /** True when visitors may open the made-up agency without a password. */
  demo: z.boolean(),
});
export type SignInOptions = z.infer<typeof signInOptionsSchema>;

/** The signed-in person. Response of GET /me. */
export const currentUserSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  email: z.string(),
  role: roleSchema,
  appLanguage: appLanguageSchema,
  agency: z.object({ name: z.string(), timeZone: z.string() }),
  /** Only for caregivers. */
  caregiver: z.object({ id: z.uuid(), spokenLanguage: spokenLanguageSchema }).nullable(),
});
export type CurrentUser = z.infer<typeof currentUserSchema>;

/** Response of POST /auth/login and POST /auth/demo. The apps also save this on the device. */
export const sessionSchema = z.object({ token: z.string(), user: currentUserSchema });
export type Session = z.infer<typeof sessionSchema>;

/** Body of PATCH /me. */
export const updateMeSchema = z.object({ appLanguage: appLanguageSchema });
export type UpdateMe = z.infer<typeof updateMeSchema>;
