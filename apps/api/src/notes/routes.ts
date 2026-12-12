import { raw, Router } from 'express';
import { z } from 'zod';
import { MAX_NOTE_BYTES } from '@carevisit/shared';
import { requireRole, requireUser, signedInUser } from '../auth/middleware';
import type { Tokens } from '../auth/token';
import type { Db } from '../db';
import { HttpError, parseInput } from '../http-error';
import { addNote, getNote, retryNote, type NoteIntake } from './notes';

const params = z.object({ id: z.uuid() });

/** Drafts belong to the caregiver, so none of these are open to the office. */
export function noteRoutes(db: Db, tokens: Tokens, intake: NoteIntake): Router {
  const router = Router();
  const signedIn = requireUser(db, tokens);
  const caregiver = requireRole('caregiver');

  router.get('/visits/:id/note', signedIn, caregiver, async (req, res) => {
    const { id } = parseInput(params, req.params);
    res.json({ note: await getNote(db, signedInUser(res), id) });
  });

  router.post(
    '/visits/:id/notes',
    signedIn,
    caregiver,
    raw({ type: 'audio/*', limit: MAX_NOTE_BYTES }),
    async (req, res) => {
      const { id } = parseInput(params, req.params);
      const body: unknown = req.body;
      if (!Buffer.isBuffer(body)) throw new HttpError(415, 'Send the recording as audio');
      res.json({ note: await addNote(db, intake, signedInUser(res), id, body) });
    },
  );

  router.post('/notes/:id/retry', signedIn, caregiver, async (req, res) => {
    const { id } = parseInput(params, req.params);
    res.json({ note: await retryNote(db, intake, signedInUser(res), id) });
  });

  return router;
}
