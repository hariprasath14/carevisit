import { Router } from 'express';
import { z } from 'zod';
import {
  approveVisitSchema,
  checkSchema,
  periodSchema,
  updateTaskSchema,
  visitDaySchema,
} from '@carevisit/shared';
import { requireRole, requireUser, signedInUser } from '../auth/middleware';
import type { Tokens } from '../auth/token';
import type { Db } from '../db';
import { parseInput } from '../http-error';
import { checkVisit } from './check';
import { getVisit, setTask } from './detail';
import { getBoard, listVisits, listVisitsBetween } from './list';
import { approveVisit, getHistory, listToReview } from './review';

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
    res.json(await getBoard(db, signedInUser(res), date));
  });

  router.get('/visits', signedIn, requireRole('coordinator'), async (req, res) => {
    const period = parseInput(periodSchema, req.query);
    res.json(await listVisitsBetween(db, signedInUser(res), period));
  });

  router.get('/review', signedIn, requireRole('coordinator'), async (_req, res) => {
    res.json(await listToReview(db, signedInUser(res)));
  });

  router.post('/visits/:id/approve', signedIn, requireRole('coordinator'), async (req, res) => {
    const { id } = parseInput(visitParams, req.params);
    const input = parseInput(approveVisitSchema, req.body);
    res.json(await approveVisit(db, signedInUser(res), id, input));
  });

  router.get('/visits/:id/audit', signedIn, requireRole('coordinator'), async (req, res) => {
    const { id } = parseInput(visitParams, req.params);
    res.json(await getHistory(db, signedInUser(res), id));
  });

  router.get('/visits/:id', signedIn, async (req, res) => {
    const { id } = parseInput(visitParams, req.params);
    res.json(await getVisit(db, signedInUser(res), id));
  });

  for (const [path, type] of [
    ['check-in', 'check_in'],
    ['check-out', 'check_out'],
  ] as const) {
    router.post(`/visits/:id/${path}`, signedIn, requireRole('caregiver'), async (req, res) => {
      const { id } = parseInput(visitParams, req.params);
      const input = parseInput(checkSchema, req.body);
      res.json(await checkVisit(db, signedInUser(res), id, type, input));
    });
  }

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
