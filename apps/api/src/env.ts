import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const envSchema = z.object({
  DATABASE_URL: z.url(),
  API_PORT: z.coerce.number().int().positive().default(4000),
  WEB_ORIGINS: z
    .string()
    .default('http://localhost:5173')
    .transform((value) => value.split(',').map((origin) => origin.trim())),
});

export type Env = z.infer<typeof envSchema>;

/** Reads settings from the root .env file (if there is one) and the environment. */
export function loadEnv(): Env {
  const file = fileURLToPath(new URL('../../../.env', import.meta.url));
  if (existsSync(file)) process.loadEnvFile(file);

  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    throw new Error(
      `Settings are missing or wrong. Copy .env.example to .env.\n${z.prettifyError(result.error)}`,
    );
  }
  return result.data;
}
