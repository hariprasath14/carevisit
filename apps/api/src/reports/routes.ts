import { Router, type Response } from 'express';
import {
  exportSchema,
  periodSchema,
  recordsFileName,
  timesheetsFileName,
  weekSchema,
} from '@carevisit/shared';
import { requireRole, requireUser, signedInUser } from '../auth/middleware';
import type { Tokens } from '../auth/token';
import type { Db } from '../db';
import { parseInput } from '../http-error';
import { listRecords, recordsCsv, recordsJson } from './records';
import { getTimesheets, timesheetsCsv } from './timesheets';

function sendFile(res: Response, name: string, content: string): void {
  // Sets the kind of file too, from its name.
  res.attachment(name).set('Cache-Control', 'no-store').send(content);
}

/** Visit records and hours, to look at and to download. Only for the office. */
export function reportRoutes(db: Db, tokens: Tokens): Router {
  const router = Router();
  const signedIn = requireUser(db, tokens);
  const officeOnly = requireRole('coordinator');

  router.get('/records', signedIn, officeOnly, async (req, res) => {
    res.json(await listRecords(db, signedInUser(res), parseInput(periodSchema, req.query)));
  });

  router.get('/exports/evv', signedIn, officeOnly, async (req, res) => {
    const user = signedInUser(res);
    const { format, ...period } = parseInput(exportSchema, req.query);
    const records = await listRecords(db, user, period);
    sendFile(
      res,
      recordsFileName(period, format),
      format === 'csv'
        ? recordsCsv(records, user.agency.timeZone)
        : recordsJson(records, user.agency),
    );
  });

  router.get('/timesheets', signedIn, officeOnly, async (req, res) => {
    const { week } = parseInput(weekSchema, req.query);
    res.json(await getTimesheets(db, signedInUser(res), week));
  });

  router.get('/exports/timesheets', signedIn, officeOnly, async (req, res) => {
    const { week } = parseInput(weekSchema, req.query);
    const sheets = await getTimesheets(db, signedInUser(res), week);
    sendFile(res, timesheetsFileName(week), timesheetsCsv(sheets));
  });

  return router;
}
