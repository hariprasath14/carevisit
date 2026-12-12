import { raw, Router } from 'express';
import { z } from 'zod';
import {
  changeNoteSchema,
  confirmNoteSchema,
  MAX_NOTE_BYTES,
  seeConcernsSchema,
} from '@carevisit/shared';
import { requireRole, requireUser, signedInUser } from '../auth/middleware';
import type { Tokens } from '../auth/token';
import type { Db } from '../db';
import { HttpError, parseInput } from '../http-error';
import { seeConcerns } from './concerns';
import {
  addNote,
  changeNote,
  confirmNote,
  getNote,
  readRecording,
  retryNote,
  type NoteIntake,
} from './notes';

const params = z.object({ id: z.uuid() });

/** Drafts belong to the caregiver. The office can only use a confirmed note. */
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

  router.patch('/notes/:id', signedIn, caregiver, async (req, res) => {
    const { id } = parseInput(params, req.params);
    const change = parseInput(changeNoteSchema, req.body);
    res.json({ note: await changeNote(db, intake, signedInUser(res), id, change) });
  });

  router.post('/notes/:id/confirm', signedIn, caregiver, async (req, res) => {
    const { id } = parseInput(params, req.params);
    const input = parseInput(confirmNoteSchema, req.body);
    res.json({ note: await confirmNote(db, signedInUser(res), id, input) });
  });

  router.post('/notes/:id/seen', signedIn, requireRole('coordinator'), async (req, res) => {
    const { id } = parseInput(params, req.params);
    const input = parseInput(seeConcernsSchema, req.body);
    res.json(await seeConcerns(db, signedInUser(res), id, input));
  });

  router.get('/notes/:id/audio', signedIn, requireRole('coordinator'), async (req, res) => {
    const { id } = parseInput(params, req.params);
    const { bytes, type } = await readRecording(db, intake, signedInUser(res), id);
    res.set({ 'Content-Type': type, 'Cache-Control': 'private, no-store' }).send(bytes);
  });

  return router;
}
