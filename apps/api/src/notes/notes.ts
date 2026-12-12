import { createHash } from 'node:crypto';
import {
  noteFieldsSchema,
  spokenLanguageSchema,
  suggestedConcernSchema,
  type VisitNote,
} from '@carevisit/shared';
import type { SignedInUser } from '../auth/users';
import type { Db } from '../db';
import type { CareNote } from '../generated/prisma/client';
import { HttpError } from '../http-error';
import { visitsFor } from '../visits/list';
import { lockVisit } from '../visits/lock';
import { audioKind, type AudioStore } from './audio-store';
import type { AddToQueue } from './queue';

/** Keeps the cost of the voice services in check. */
export const NOTES_PER_DAY = 30;
const DAY = 24 * 60 * 60_000;

/** What the routes need to accept a recording. */
export interface NoteIntake {
  audio: AudioStore;
  addToQueue: AddToQueue;
}

export const toVisitNote = (note: CareNote): VisitNote => ({
  id: note.id,
  language: spokenLanguageSchema.parse(note.language),
  progress: note.progress,
  problem: note.problem,
  confirmed: note.status === 'confirmed',
  transcript: note.transcript,
  fields: noteFieldsSchema.parse(note.fields ?? {}),
  englishNote: note.englishNote,
  localNote: note.localNote,
  concerns: suggestedConcernSchema.array().parse(note.suggestedConcerns ?? []),
});

/** The caregiver's newest note for a visit. Older recordings are kept, but not shown. */
export async function getNote(
  db: Db,
  user: SignedInUser,
  visitId: string,
): Promise<VisitNote | null> {
  const visit = await db.visit.findFirst({
    where: { ...visitsFor(user), id: visitId },
    select: { notes: { orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 1 } },
  });
  if (!visit) throw new HttpError(404, 'This visit was not found');
  const [note] = visit.notes;
  return note ? toVisitNote(note) : null;
}

/**
 * Keeps a recording and puts it in line to become a note. Only the visit's caregiver can,
 * between check-in and check-out. Sending the same recording again returns the first note.
 */
export async function addNote(
  db: Db,
  { audio, addToQueue }: NoteIntake,
  user: SignedInUser,
  visitId: string,
  bytes: Buffer,
): Promise<VisitNote> {
  const kind = audioKind(bytes);
  if (!kind) throw new HttpError(415, 'This is not a recording the app can use');
  const { agencyId, caregiver } = user;
  if (!caregiver) throw new HttpError(403, 'Only a caregiver can record a note');

  const note = await db.$transaction(async (tx) => {
    // Waits for a check-out at the same moment, so a note cannot slip in after it.
    await lockVisit(tx, user, visitId);
    const visit = await tx.visit.findFirst({ where: { ...visitsFor(user), id: visitId } });
    if (!visit) throw new HttpError(404, 'This visit was not found');

    const fingerprint = createHash('sha256').update(bytes).digest('hex');
    const audioKey = `${agencyId}/${visitId}/${fingerprint}.${kind}`;
    const sent = await tx.careNote.findUnique({
      where: { agencyId_audioKey: { agencyId, audioKey } },
    });
    if (sent) return sent;

    if (!visit.checkedInAt || visit.checkedOutAt) {
      throw new HttpError(409, 'Notes can only be recorded between check-in and check-out');
    }
    const today = await tx.careNote.count({
      where: {
        agencyId,
        visit: { caregiverId: caregiver.id },
        createdAt: { gt: new Date(Date.now() - DAY) },
      },
    });
    if (today >= NOTES_PER_DAY) throw new HttpError(429, 'Too many recordings today');

    await audio.save(audioKey, bytes);
    const created = await tx.careNote.create({
      data: { agencyId, visitId, audioKey, language: caregiver.spokenLanguage },
    });
    await addToQueue(tx, created.id);
    return created;
  });
  return toVisitNote(note);
}

/** Works on a failed note again, from the recording that was kept. */
export async function retryNote(
  db: Db,
  { addToQueue }: NoteIntake,
  user: SignedInUser,
  noteId: string,
): Promise<VisitNote> {
  const mine = { agencyId: user.agencyId, id: noteId, visit: visitsFor(user) };
  return db.$transaction(async (tx) => {
    const { count } = await tx.careNote.updateMany({
      where: { ...mine, progress: 'failed' },
      data: { progress: 'waiting', problem: null },
    });
    const note = await tx.careNote.findFirst({ where: mine });
    if (!note) throw new HttpError(404, 'This note was not found');
    if (count === 1) await addToQueue(tx, note.id);
    return toVisitNote(note);
  });
}
