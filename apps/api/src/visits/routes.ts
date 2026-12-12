import { Router } from 'express';
import { z } from 'zod';
import { updateTaskSchema, visitDaySchema } from '@carevisit/shared';
import { requireRole, requireUser, signedInUser } from '../auth/middleware';
import type { Tokens } from '../auth/token';
import type { Db } from '../db';
import { parseInput } from '../http-error';
import { getVisit, setTask } from './detail';
import { listVisits } from './list';

const visitParams = z.object({ id: z.uuid() });
const taskParams = visitParams.extend({ taskId: z.uuid() });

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

  router.get('/visits/:id', signedIn, async (req, res) => {
    const { id } = parseInput(visitParams, req.params);
    res.json(await getVisit(db, signedInUser(res), id));
  });

  router.patch(
    '/visits/:id/tasks/:taskId',
    signedIn,
    requireRole('caregiver'),
    async (req, res) => {
      const { id, taskId } = parseInput(taskParams, req.params);
      const { done } = parseInput(updateTaskSchema, req.body);
      res.json(await setTask(db, signedInUser(res), id, taskId, done));
    },
  );

  return router;
}
