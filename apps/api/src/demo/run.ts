import { z } from 'zod';
import { createDb } from '../db';
import { loadEnv } from '../env';
import { seedDemo } from './seed';

/** Enough for a full week before this one. */
const PAST_DAYS = 13;

const demoEnvSchema = z.object({
  DEMO_HOME_LAT: z.string().min(1).pipe(z.coerce.number<string>().min(-80).max(80)),
  DEMO_HOME_LNG: z.string().min(1).pipe(z.coerce.number<string>().min(-180).max(180)),
  DEMO_TIME_ZONE: z.string().refine((zone) => {
    try {
      new Intl.DateTimeFormat('en', { timeZone: zone });
      return true;
    } catch {
      return false;
    }
  }, 'Use a name such as Asia/Kolkata'),
  DEMO_PASSWORD: z.string().min(8),
  ALLOW_DEMO_RESET: z.stringbool().default(false),
});

async function main() {
  const reset = process.argv.includes('--reset');
  const env = loadEnv();
  const parsed = demoEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    throw new Error(
      `Demo settings are missing. Copy them from .env.example.\n${z.prettifyError(parsed.error)}`,
    );
  }
  const demo = parsed.data;

  const host = new URL(env.DATABASE_URL).hostname;
  const isLocal = ['localhost', '127.0.0.1', '[::1]'].includes(host);
  if (reset && !isLocal && !demo.ALLOW_DEMO_RESET) {
    throw new Error('This is not your local database, so its data was not removed.');
  }

  const db = createDb(env.DATABASE_URL);
  try {
    if (!reset && (await db.agency.count()) > 0) {
      console.log('The database already has data. Run pnpm db:reset to start again.');
      return;
    }
    await seedDemo(
      db,
      {
        now: new Date(),
        home: { lat: demo.DEMO_HOME_LAT, lng: demo.DEMO_HOME_LNG },
        timeZone: demo.DEMO_TIME_ZONE,
        password: demo.DEMO_PASSWORD,
        pastDays: PAST_DAYS,
      },
      reset,
    );
    const [clients, caregivers, visits] = await Promise.all([
      db.client.count(),
      db.caregiver.count(),
      db.visit.count(),
    ]);
    console.log(`Ready: ${clients} clients, ${caregivers} caregivers and ${visits} visits.`);
  } finally {
    await db.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
