import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const root = fileURLToPath(new URL('../../..', import.meta.url));

/** The value in .env.example. Anyone can read it, so it must never be used online. */
const EXAMPLE_SECRET = 'local-only-change-me-before-going-online';

const envSchema = z
  .object({
    DATABASE_URL: z.url(),
    /** Signs the sign-in tokens. */
    JWT_SECRET: z
      .string()
      .min(32)
      .refine(
        (secret) => process.env.NODE_ENV !== 'production' || secret !== EXAMPLE_SECRET,
        'Set your own long random value',
      ),
    /** Off unless it is turned on. */
    DEMO_SIGN_IN: z.stringbool().default(false),
    /** Who turns a recording into text, and who turns that text into a note. */
    TRANSCRIBE_PROVIDER: z.enum(['fake', 'elevenlabs', 'groq']).default('fake'),
    NOTE_PROVIDER: z.enum(['fake', 'groq']).default('fake'),
    GROQ_API_KEY: z.string().trim().default(''),
    ELEVENLABS_API_KEY: z.string().trim().default(''),
    /** The private folder for recordings. A relative path starts at the project's root. */
    AUDIO_DIR: z.string().min(1).default('storage/audio'),
    API_PORT: z.coerce.number().int().positive().default(4000),
    WEB_ORIGINS: z
      .string()
      .default('http://localhost:5173')
      .transform((value) => value.split(',').map((origin) => origin.trim())),
  })
  .refine(
    (env) =>
      env.GROQ_API_KEY || (env.TRANSCRIBE_PROVIDER !== 'groq' && env.NOTE_PROVIDER !== 'groq'),
    { path: ['GROQ_API_KEY'], message: 'Needed when a provider is set to groq' },
  )
  .refine((env) => env.ELEVENLABS_API_KEY || env.TRANSCRIBE_PROVIDER !== 'elevenlabs', {
    path: ['ELEVENLABS_API_KEY'],
    message: 'Needed when TRANSCRIBE_PROVIDER is elevenlabs',
  });

export type Env = z.infer<typeof envSchema>;

/** Reads settings from the root .env file (if there is one) and the environment. */
export function loadEnv(): Env {
  const file = resolve(root, '.env');
  if (existsSync(file)) process.loadEnvFile(file);

  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    throw new Error(
      `Settings are missing or wrong. Copy .env.example to .env.\n${z.prettifyError(result.error)}`,
    );
  }
  return { ...result.data, AUDIO_DIR: resolve(root, result.data.AUDIO_DIR) };
}
