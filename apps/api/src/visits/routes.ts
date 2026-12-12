import { Router } from 'express';
import { visitDaySchema } from '@carevisit/shared';
import { requireRole, requireUser, signedInUser } from '../auth/middleware';
import type { Tokens } from '../auth/token';
import type { Db } from '../db';
import { parseInput } from '../http-error';
import { listVisits } from './list';

export function visitRoutes(db: Db, tokens: Tokens): Router {
  const router = Router();
  const signedIn = requireUser(db, tokens);

  router.get('/caregiver/visits', signedIn, requireRole('caregiver'), async (req, res) => {
    const { date } = parseInput(visitDaySchema, req.query);
    res.json(await listVisits(db, signedInUser(res), date));
  });

  router.get('/board', signedIn, requireRole('coordinator'), async (req, res) => {
    const { date } = parseInput(visitDaySchema, req.query);
    res.json(await listVisits(db, signedInUser(res), date));
  });

  return router;
}
