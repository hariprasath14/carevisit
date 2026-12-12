import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express, { type ErrorRequestHandler, type Express } from 'express';
import helmet from 'helmet';
import type { Logger } from 'pino';
import { pinoHttp } from 'pino-http';
import type { Health } from '@carevisit/shared';
import { authRoutes } from './auth/routes';
import { createTokens } from './auth/token';
import type { Db } from './db';
import { HttpError } from './http-error';
import type { NoteIntake } from './notes/notes';
import { noteRoutes } from './notes/routes';
import { reportRoutes } from './reports/routes';
import { visitRoutes } from './visits/routes';

interface AppOptions {
  logger: Logger;
  webOrigins: string[];
  db: Db;
  jwtSecret: string;
  /** Lets visitors open the made-up agency without a password. */
  demoSignIn: boolean;
  notes: NoteIntake;
  checkHealth: () => Promise<Health>;
}

/** Pictures of the made-up people. Anyone may load them, because a picture cannot send a token. */
const PHOTOS = fileURLToPath(new URL('../photos', import.meta.url));

/** Errors Express makes itself for a bad request, such as broken JSON. */
const isBadRequest = (error: unknown): error is Error & { status: number } =>
  error instanceof Error &&
  'status' in error &&
  typeof error.status === 'number' &&
  error.status >= 400 &&
  error.status < 500;

export function createApp({
  logger,
  webOrigins,
  db,
  jwtSecret,
  demoSignIn,
  notes,
  checkHealth,
}: AppOptions): Express {
  const app = express();
  const tokens = createTokens(jwtSecret);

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

  app.use(
    '/photos',
    // The dashboard is on another address, and Helmet would keep the pictures from it.
    helmet.crossOriginResourcePolicy({ policy: 'cross-origin' }),
    express.static(PHOTOS, { maxAge: '1 day' }),
  );
  app.use(authRoutes(db, tokens, { demoSignIn }));
  app.use(visitRoutes(db, tokens));
  app.use(noteRoutes(db, tokens, notes));
  app.use(reportRoutes(db, tokens));

  app.use((_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  const onError: ErrorRequestHandler = (error: unknown, req, res, next) => {
    if (res.headersSent) {
      next(error);
      return;
    }
    if (error instanceof HttpError) {
      res.status(error.status).json({ error: error.message, ...error.details });
      return;
    }
    if (isBadRequest(error)) {
      res.status(error.status).json({ error: 'The request could not be read' });
      return;
    }
    req.log.error({ err: error }, 'Request failed');
    res.status(500).json({ error: 'Something went wrong' });
  };
  app.use(onError);

  return app;
}
