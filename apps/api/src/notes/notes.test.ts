import { pino } from 'pino';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, MAX_NOTE_BYTES, type ApiClient, type Recording } from '@carevisit/shared';
import { startTestApi, testAudio, testPassword, type TestApi } from '../../test/test-app';
import { testDatabaseUrl } from '../../test/test-db';
import { createDb } from '../db';
import { seedDemo } from '../demo/seed';
import { createFakeTranscriber, createFakeWriter } from './fake';
import { NOTES_PER_DAY } from './notes';
import { processNote, type NoteTools } from './process';
import { startNoteQueue } from './queue';

const db = createDb(testDatabaseUrl());
const home = { lat: 13.0418, lng: 80.2341 };
let api: TestApi;
let priya: ApiClient;
let token: string;
let visitId: string;

/** A very short "recording": the right first bytes, then something to tell them apart. */
const recording = (text = 'one'): Recording => {
  const bytes = new Uint8Array(Buffer.from(`\0\0\0\x18ftypM4A ${text}`, 'latin1'));
  return { bytes: bytes.buffer, type: 'audio/mp4' };
};
const statusOf = (request: Promise<unknown>) =>
  request.then(
    () => 200,
    (error: unknown) => (error instanceof ApiError ? error.status : error),
  );
const tools = (changes: Partial<NoteTools> = {}): NoteTools => ({
  audio: testAudio,
  transcriber: createFakeTranscriber(0),
  writer: createFakeWriter(0),
  ...changes,
});
const sendOne = async (text?: string): Promise<string> => {
  const note = await priya.sendNote(visitId, recording(text));
  if (!note) throw new Error('No note came back');
  return note.id;
};
const broken = () => Promise.reject(new Error('The service is down'));

beforeAll(async () => {
  api = await startTestApi(db);
});
afterAll(async () => {
  api.close();
  await db.$disconnect();
});
beforeEach(async () => {
  const options = { now: new Date(), home, timeZone: 'Asia/Kolkata', password: testPassword };
  await seedDemo(db, options, true);
  api.queued.length = 0;
  ({ client: priya, token } = await api.signIn('priya.raman@example.com'));
  const visit = await db.visit.findFirstOrThrow({
    where: { caregiver: { name: 'Priya Raman' }, checkedInAt: null },
    orderBy: { scheduledStart: 'asc' },
  });
  visitId = visit.id;
  await db.visit.update({
    where: { id: visitId },
    data: { checkedInAt: new Date(Date.now() - 60_000) },
  });
}, 60_000);

describe('sending a recording', () => {
  it('keeps it and puts one note in line', async () => {
    expect(await priya.visitNote(visitId)).toBeNull();
    const id = await sendOne();
    expect(await priya.visitNote(visitId)).toMatchObject({
      id,
      progress: 'waiting',
      language: 'ta-IN',
      confirmed: false,
    });
    expect(api.queued).toEqual([id]);
    const { audioKey } = await db.careNote.findUniqueOrThrow({ where: { id } });
    const kept = await testAudio.read(audioKey ?? '');
    expect(kept.equals(Buffer.from(recording().bytes))).toBe(true);
  });

  it('makes one note when the same recording arrives twice, even after check-out', async () => {
    const id = await sendOne();
    expect(await sendOne()).toBe(id);
    await db.visit.update({ where: { id: visitId }, data: { checkedOutAt: new Date() } });
    expect(await sendOne()).toBe(id);
    expect(api.queued).toHaveLength(1);
  });

  it('shows the newest of two recordings and keeps both', async () => {
    await sendOne('one');
    const second = await sendOne('two');
    expect((await priya.visitNote(visitId))?.id).toBe(second);
    expect(await db.careNote.count({ where: { visitId } })).toBe(2);
  });

  it('works only between check-in and check-out', async () => {
    await db.visit.update({ where: { id: visitId }, data: { checkedInAt: null } });
    expect(await statusOf(sendOne())).toBe(409);
    await db.visit.update({
      where: { id: visitId },
      data: { checkedInAt: new Date(Date.now() - 60_000), checkedOutAt: new Date() },
    });
    expect(await statusOf(sendOne())).toBe(409);
    expect(api.queued).toEqual([]);
  });

  it('is only for the visit’s own caregiver', async () => {
    const { client: anita } = await api.signIn('anita.sharma@example.com');
    const { client: nina } = await api.signIn('nina.brooks@example.com');
    const id = await sendOne();
    expect(await statusOf(anita.sendNote(visitId, recording()))).toBe(404);
    expect(await statusOf(anita.visitNote(visitId))).toBe(404);
    expect(await statusOf(anita.retryNote(id))).toBe(404);
    // The office does not see drafts.
    expect(await statusOf(nina.visitNote(visitId))).toBe(403);
    expect(await statusOf(nina.sendNote(visitId, recording()))).toBe(403);
  });

  it('refuses files that are not recordings, or are too big', async () => {
    const text: Recording = { bytes: new TextEncoder().encode('hello').buffer, type: 'audio/mp4' };
    expect(await statusOf(priya.sendNote(visitId, text))).toBe(415);
    const huge: Recording = { bytes: new ArrayBuffer(MAX_NOTE_BYTES + 1), type: 'audio/mp4' };
    expect(await statusOf(priya.sendNote(visitId, huge))).toBe(413);
    const res = await fetch(`${api.baseUrl}/visits/${visitId}/notes`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'text/plain' },
      body: 'hello',
    });
    expect(res.status).toBe(415);
  });

  it('has a daily limit for each caregiver', async () => {
    const { agencyId } = await db.visit.findUniqueOrThrow({ where: { id: visitId } });
    const rows = Array.from({ length: NOTES_PER_DAY }, () => ({
      agencyId,
      visitId,
      language: 'ta-IN',
    }));
    await db.careNote.createMany({ data: rows });
    expect(await statusOf(sendOne())).toBe(429);
  });
});

describe('turning a recording into a draft', () => {
  it('fills in the note, and tells the office nothing yet', async () => {
    const concerns = await db.concern.count();
    const id = await sendOne();
    await processNote(db, tools(), id, false);
    expect(await priya.visitNote(visitId)).toMatchObject({
      progress: 'ready',
      confirmed: false,
      fields: { meals: 'Half of breakfast', pain: 'Left leg' },
      concerns: [{ type: 'pain', summary: 'Pain in the left leg' }],
    });
    expect(await db.concern.count()).toBe(concerns);
    expect(await db.careNote.findUnique({ where: { id } })).toMatchObject({
      changeInCondition: true,
      model: 'fake + fake',
    });
  });

  it('never changes a finished note', async () => {
    const id = await sendOne();
    await processNote(db, tools(), id, false);
    const transcribe = vi.fn(broken);
    await processNote(db, tools({ transcriber: { name: 'x', transcribe } }), id, true);
    expect(transcribe).not.toHaveBeenCalled();
    expect((await priya.visitNote(visitId))?.progress).toBe('ready');
  });

  it('tells the caregiver when no words were heard', async () => {
    const transcriber = { name: 'x', transcribe: () => Promise.resolve('') };
    await processNote(db, tools({ transcriber }), await sendOne(), false);
    expect(await priya.visitNote(visitId)).toMatchObject({
      progress: 'failed',
      problem: 'no_speech',
    });
  });

  it('fails only on the last try, keeps the text, and can be tried again', async () => {
    const id = await sendOne();
    const down = tools({ writer: { name: 'x', write: broken } });
    await expect(processNote(db, down, id, false)).rejects.toThrow('down');
    expect((await priya.visitNote(visitId))?.progress).toBe('working');
    await expect(processNote(db, down, id, true)).rejects.toThrow('down');
    const failed = await priya.visitNote(visitId);
    expect(failed).toMatchObject({ progress: 'failed', problem: 'service' });
    expect(failed?.transcript).toBeTruthy();

    expect(await priya.retryNote(id)).toMatchObject({ progress: 'waiting', problem: null });
    expect(await priya.retryNote(id)).toMatchObject({ progress: 'waiting' });
    expect(api.queued).toEqual([id, id]);
    // The text is already there, so the recording is not sent to the service again.
    const transcribe = vi.fn(broken);
    await processNote(db, tools({ transcriber: { name: 'x', transcribe } }), id, false);
    expect(transcribe).not.toHaveBeenCalled();
    expect((await priya.visitNote(visitId))?.progress).toBe('ready');
  });

  it('does not save a made-up worry', async () => {
    const writer = createFakeWriter(0);
    const invents = {
      name: 'x',
      write: async (...asked: Parameters<typeof writer.write>) => ({
        ...((await writer.write(...asked)) as object),
        concerns: [{ type: 'fall', summary: 'A fall', quote: 'கீழே விழுந்தார்', noteText: '' }],
      }),
    };
    await processNote(db, tools({ writer: invents }), await sendOne(), false);
    expect(await priya.visitNote(visitId)).toMatchObject({
      progress: 'failed',
      problem: 'service',
      concerns: [],
    });
  });
});

describe('the queue', () => {
  it('works on a note in the background, and forgets one that was not saved', async () => {
    const transcribe = vi.fn(createFakeTranscriber(0).transcribe);
    const queue = await startNoteQueue(
      testDatabaseUrl(),
      db,
      tools({ transcriber: { name: 'fake', transcribe } }),
      pino({ level: 'silent' }),
    );
    try {
      const undone = await sendOne('undone');
      const cancelled = db.$transaction(async (tx) => {
        await queue.add(tx, undone);
        throw new Error('changed my mind');
      });
      await expect(cancelled).rejects.toThrow('changed my mind');

      const id = await sendOne('kept');
      await db.$transaction((tx) => queue.add(tx, id));
      await vi.waitFor(
        async () => {
          expect((await priya.visitNote(visitId))?.progress).toBe('ready');
        },
        { timeout: 15_000, interval: 200 },
      );
      expect(transcribe).toHaveBeenCalledTimes(1);
    } finally {
      await queue.stop();
    }
  }, 40_000);
});
