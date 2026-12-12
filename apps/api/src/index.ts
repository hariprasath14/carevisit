import { pino } from 'pino';
import { createApp } from './app';
import { checkHealth, createDb } from './db';
import { loadEnv } from './env';

const env = loadEnv();
const logger = pino();
const db = createDb(env.DATABASE_URL);

const app = createApp({
  logger,
  webOrigins: env.WEB_ORIGINS,
  db,
  jwtSecret: env.JWT_SECRET,
  demoSignIn: env.DEMO_SIGN_IN,
  checkHealth: () => checkHealth(db),
});

const server = app.listen(env.API_PORT, (error) => {
  if (error) {
    logger.error({ err: error }, 'API could not start');
    process.exit(1);
  }
  logger.info(`API ready on http://localhost:${env.API_PORT}`);
});

function stop() {
  server.close(() => {
    void db.$disconnect().then(() => process.exit(0));
  });
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
