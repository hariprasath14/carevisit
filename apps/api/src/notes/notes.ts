import { createHash } from 'node:crypto';
import {
  noteFieldsSchema,
  spokenLanguageSchema,
  suggestedConcernSchema,
  type ChangeNote,
  type ConfirmNote,
  type VisitNote,
} from '@carevisit/shared';
import type { SignedInUser } from '../auth/users';
import type { Db } from '../db';
import type { CareNote, Prisma } from '../generated/prisma/client';
import { HttpError } from '../http-error';
import { visitsFor } from '../visits/list';
import { lockVisit } from '../visits/lock';
import { audioKind, type AudioStore } from './audio-store';
import type { AddToQueue } from './queue';

/** Keeps the cost of the voice services in check. */
export const NOTES_PER_DAY = 30;
const DAY = 24 * 60 * 60_000;
/** The same for changes to one note. */
export const CHANGES_PER_NOTE = 20;

const newestFirst = [{ createdAt: 'desc' }, { id: 'desc' }] as const;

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
  confirmedAt: note.confirmedAt?.toISOString() ?? null,
  revision: note.revision,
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
    select: { notes: { orderBy: [...newestFirst], take: 1 } },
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
    const saved = await tx.careNote.count({ where: { agencyId, visitId, status: 'confirmed' } });
    if (saved > 0) throw new HttpError(409, 'The note for this visit is already saved');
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

/**
 * The caregiver's own note, held until the transaction ends so only one change happens at a time.
 * Only the newest note of a visit counts.
 */
async function lockNote(
  tx: Prisma.TransactionClient,
  user: SignedInUser,
  noteId: string,
): Promise<CareNote> {
  const mine = { agencyId: user.agencyId, id: noteId, visit: visitsFor(user) };
  const found = await tx.careNote.findFirst({ where: mine, select: { visitId: true } });
  if (!found) throw new HttpError(404, 'This note was not found');
  const { visitId } = found;
  await lockVisit(tx, user, visitId);
  const note = await tx.careNote.findFirstOrThrow({
    where: { agencyId: user.agencyId, visitId },
    orderBy: [...newestFirst],
  });
  if (note.id !== noteId) throw new HttpError(409, 'There is a newer note for this visit');
  return note;
}

/** Stops a change to something the caregiver has not seen. */
function checkSeen(note: CareNote, revision: number): void {
  if (note.progress !== 'ready') throw new HttpError(409, 'This note is still being written');
  if (note.revision !== revision) throw new HttpError(409, 'This note has changed');
}

/** Where typed words are kept. For an English speaker, the English is their own note. */
function typedIn(note: CareNote, change: ChangeNote): Prisma.CareNoteUpdateInput {
  if ('englishNote' in change && note.language !== 'en-US') {
    return { englishNote: change.englishNote, changedEnglish: change.englishNote };
  }
  const own = 'englishNote' in change ? change.englishNote : change.localNote;
  // New words need new English, so English typed earlier no longer counts.
  return { localNote: own, changedNote: own, changedEnglish: null };
}

/**
 * Changes a draft, and sends it back to the AI so everything matches again. New words in the
 * caregiver's language get new English. New English is kept as it was typed. Both get a new look
 * for worries. The transcript never changes.
 */
export async function changeNote(
  db: Db,
  { addToQueue }: NoteIntake,
  user: SignedInUser,
  noteId: string,
  change: ChangeNote,
): Promise<VisitNote> {
  return db.$transaction(async (tx) => {
    const note = await lockNote(tx, user, noteId);
    if (note.status === 'confirmed') throw new HttpError(409, 'This note is already saved');
    checkSeen(note, change.revision);
    if (note.revision >= CHANGES_PER_NOTE) throw new HttpError(429, 'Too many changes');
    const changed = await tx.careNote.update({
      where: { agencyId_id: { agencyId: user.agencyId, id: noteId } },
      data: {
        revision: { increment: 1 },
        progress: 'waiting',
        ...typedIn(note, change),
      },
    });
    await addToQueue(tx, noteId);
    return toVisitNote(changed);
  });
}

/**
 * The caregiver says the note is right. Only now does the office get it, with the worries that
 * were not taken off. Saving it twice changes nothing.
 */
export async function confirmNote(
  db: Db,
  user: SignedInUser,
  noteId: string,
  { revision, leaveOut }: ConfirmNote,
): Promise<VisitNote> {
  return db.$transaction(async (tx) => {
    const note = await lockNote(tx, user, noteId);
    if (note.status === 'confirmed') return toVisitNote(note);
    checkSeen(note, revision);

    const { agencyId } = user;
    const suggested = toVisitNote(note).concerns.map((concern, i) => ({
      ...concern,
      leftOut: leaveOut.includes(i),
    }));
    const concerns = suggested.filter(({ leftOut }) => !leftOut);
    const now = new Date();
    const confirmed = await tx.careNote.update({
      where: { agencyId_id: { agencyId, id: noteId } },
      data: {
        status: 'confirmed',
        confirmedById: user.id,
        confirmedAt: now,
        suggestedConcerns: suggested,
        changeInCondition: concerns.length > 0,
      },
    });
    await tx.concern.createMany({
      data: concerns.map(({ type, summary, quote, englishText }) => ({
        agencyId,
        visitId: note.visitId,
        noteId,
        type,
        summary,
        quote,
        englishText,
        createdAt: now,
      })),
    });
    return toVisitNote(confirmed);
  });
}

/** The recording of a confirmed note, for the office. */
export async function readRecording(
  db: Db,
  { audio }: NoteIntake,
  user: SignedInUser,
  noteId: string,
): Promise<{ bytes: Buffer; type: string }> {
  const note = await db.careNote.findFirst({
    where: {
      agencyId: user.agencyId,
      id: noteId,
      status: 'confirmed',
      visit: visitsFor(user),
    },
  });
  if (!note?.audioKey) throw new HttpError(404, 'This recording was not found');
  const type = note.audioKey.endsWith('.webm') ? 'audio/webm' : 'audio/mp4';
  return { bytes: await audio.read(note.audioKey), type };
}
