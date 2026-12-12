import { pino } from 'pino';
import { createApp } from './app';
import { checkHealth, createPool } from './db';
import { loadEnv } from './env';

const env = loadEnv();
const logger = pino();
const pool = createPool(env.DATABASE_URL);
pool.on('error', (error) => logger.error({ err: error }, 'Database connection lost'));

const app = createApp({
  logger,
  webOrigins: env.WEB_ORIGINS,
  checkHealth: () => checkHealth(pool),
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
    void pool.end().then(() => process.exit(0));
  });
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
