import cors from 'cors';
import express, { type ErrorRequestHandler, type Express } from 'express';
import helmet from 'helmet';
import type { Logger } from 'pino';
import { pinoHttp } from 'pino-http';
import type { Health } from '@carevisit/shared';

interface AppOptions {
  logger: Logger;
  webOrigins: string[];
  checkHealth: () => Promise<Health>;
}

export function createApp({ logger, webOrigins, checkHealth }: AppOptions): Express {
  const app = express();

  app.use(
    pinoHttp({
      logger,
      // Keep sign-in tokens and cookies out of the logs.
      redact: ['req.headers.authorization', 'req.headers.cookie'],
    }),
  );
  app.use(helmet());
  app.use(cors({ origin: webOrigins }));
  app.use(express.json({ limit: '100kb' }));

  app.get('/health', async (req, res) => {
    try {
      res.json(await checkHealth());
    } catch (error) {
      req.log.error({ err: error }, 'Database check failed');
      const down: Health = { status: 'degraded', database: 'down', postgis: null };
      res.status(503).json(down);
    }
  });

  app.use((_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  const onError: ErrorRequestHandler = (error: unknown, req, res, next) => {
    if (res.headersSent) {
      next(error);
      return;
    }
    req.log.error({ err: error }, 'Request failed');
    res.status(500).json({ error: 'Something went wrong' });
  };
  app.use(onError);

  return app;
}
