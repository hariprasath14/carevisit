import { Router, type Response } from 'express';
import { z } from 'zod';
import {
  exportSchema,
  hoursFileName,
  periodSchema,
  recordsFileName,
  reportFilterSchema,
  weekSchema,
} from '@carevisit/shared';
import { requireRole, requireUser, signedInUser } from '../auth/middleware';
import type { Tokens } from '../auth/token';
import type { Db } from '../db';
import { parseInput } from '../http-error';
import { getHours, hoursCsv } from './hours';
import { getOverview } from './overview';
import { getCaregiverStory, getClientStory } from './people';
import { listRecords, recordsCsv, recordsJson } from './records';
import { listPeople, listVisitsBetween } from './visits';

const personParams = z.object({ id: z.uuid() });

function sendFile(res: Response, name: string, content: string): void {
  // Sets the kind of file too, from its name.
  res.attachment(name).set('Cache-Control', 'no-store').send(content);
}

/** Looking back over many visits, and files to download. Only for the office. */
export function reportRoutes(db: Db, tokens: Tokens): Router {
  const router = Router();
  const signedIn = requireUser(db, tokens);
  const officeOnly = requireRole('coordinator');

  router.get('/people', signedIn, officeOnly, async (_req, res) => {
    res.json(await listPeople(db, signedInUser(res)));
  });

  router.get('/visits', signedIn, officeOnly, async (req, res) => {
    res.json(await listVisitsBetween(db, signedInUser(res), parseInput(periodSchema, req.query)));
  });

  router.get('/clients/:id', signedIn, officeOnly, async (req, res) => {
    const { id } = parseInput(personParams, req.params);
    const { week } = parseInput(weekSchema, req.query);
    res.json(await getClientStory(db, signedInUser(res), id, week));
  });

  router.get('/caregivers/:id', signedIn, officeOnly, async (req, res) => {
    const { id } = parseInput(personParams, req.params);
    const { week } = parseInput(weekSchema, req.query);
    res.json(await getCaregiverStory(db, signedInUser(res), id, week));
  });

  router.get('/overview', signedIn, officeOnly, async (req, res) => {
    res.json(await getOverview(db, signedInUser(res), parseInput(reportFilterSchema, req.query)));
  });

  router.get('/hours', signedIn, officeOnly, async (req, res) => {
    res.json(await getHours(db, signedInUser(res), parseInput(reportFilterSchema, req.query)));
  });

  router.get('/exports/hours', signedIn, officeOnly, async (req, res) => {
    const filter = parseInput(reportFilterSchema, req.query);
    const hours = await getHours(db, signedInUser(res), filter);
    sendFile(res, hoursFileName(filter), hoursCsv(hours));
  });

  router.get('/records', signedIn, officeOnly, async (req, res) => {
    res.json(await listRecords(db, signedInUser(res), parseInput(reportFilterSchema, req.query)));
  });

  router.get('/exports/evv', signedIn, officeOnly, async (req, res) => {
    const user = signedInUser(res);
    const { format, ...filter } = parseInput(exportSchema, req.query);
    const records = await listRecords(db, user, filter);
    sendFile(
      res,
      recordsFileName(filter, format),
      format === 'csv'
        ? recordsCsv(records, user.agency.timeZone)
        : recordsJson(records, user.agency),
    );
  });

  return router;
}
