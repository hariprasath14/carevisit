import { pino } from 'pino';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, MAX_NOTE_BYTES, type ApiClient, type Recording } from '@carevisit/shared';
import { startTestApi, testAudio, testPassword, type TestApi } from '../../test/test-app';
import { testDatabaseUrl } from '../../test/test-db';
import { createDb } from '../db';
import { seedDemo } from '../demo/seed';
import { createFakeTranscriber, createFakeWriter } from './fake';
import { CHANGES_PER_NOTE, NOTES_PER_DAY } from './notes';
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
const fieldsLeftOut = {
  meals: null,
  mobility: null,
  bathing: null,
  mood: null,
  medicines_seen_taken: null,
  pain: null,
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
      confirmedAt: null,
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
      confirmedAt: null,
      fields: { meals: 'Half of breakfast', pain: 'Left leg' },
      concerns: [{ type: 'pain', summary: 'Pain in the left leg' }],
    });
    expect(await db.concern.count()).toBe(concerns);
    expect(await db.careNote.findUnique({ where: { id } })).toMatchObject({
      changeInCondition: true,
      model: 'fake + fake',
    });
  });

  it('shows an English speaker the very words the office gets', async () => {
    const id = await sendOne();
    await db.careNote.update({ where: { id }, data: { language: 'en-US' } });
    const text = 'So, um, his left leg hurts.';
    const writer = {
      name: 'x',
      write: () =>
        Promise.resolve({
          ...fieldsLeftOut,
          concerns: [
            {
              type: 'pain',
              summary: 'Leg pain',
              quote: 'his left leg hurts',
              noteText: 'His left leg hurts.',
              englishText: 'The client reports leg pain.',
            },
          ],
          englishNote: 'The client reports leg pain.',
          localNote: 'His left leg hurts.',
        }),
    };
    const transcriber = { name: 'x', transcribe: () => Promise.resolve(text) };
    await processNote(db, tools({ transcriber, writer }), id, false);
    expect(await priya.visitNote(visitId)).toMatchObject({
      localNote: 'His left leg hurts.',
      englishNote: 'His left leg hurts.',
      concerns: [{ englishText: 'His left leg hurts.' }],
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

const newWords = 'குளிக்க உதவினேன். அவருக்கு வலது கை வலிக்கிறது.';
/** Writes a note with one worry, quoted from whatever words it is given. */
const armWriter = {
  name: 'fake',
  write: vi.fn<NoteTools['writer']['write']>(() =>
    Promise.resolve({
      meals: null,
      mobility: null,
      bathing: 'Helped with bath',
      mood: null,
      medicines_seen_taken: null,
      pain: 'Right arm',
      concerns: [
        {
          type: 'pain',
          summary: 'Pain in the right arm',
          quote: 'வலது கை வலிக்கிறது',
          noteText: 'tidied up',
          englishText: 'Their right arm hurts.',
        },
      ],
      englishNote: 'Helped with the bath. Their right arm hurts.',
      localNote: 'tidied up',
    }),
  ),
};
const readyNote = async (text?: string) => {
  const id = await sendOne(text);
  await processNote(db, tools(), id, false);
  api.queued.length = 0;
  return id;
};
const office = async () => (await api.signIn('nina.brooks@example.com')).client;

describe('changing a draft', () => {
  it('writes the English again from the new words, and keeps what was heard', async () => {
    const id = await readyNote();
    const before = await priya.visitNote(visitId);
    const waiting = await priya.changeNote(id, { revision: 0, localNote: `  ${newWords} ` });
    expect(waiting).toMatchObject({ progress: 'waiting', revision: 1, localNote: newWords });
    expect(api.queued).toEqual([id]);

    await processNote(db, tools({ writer: armWriter }), id, false);
    expect(armWriter.write).toHaveBeenCalledWith(newWords, 'ta-IN', {});
    expect(await priya.visitNote(visitId)).toMatchObject({
      progress: 'ready',
      transcript: before?.transcript,
      localNote: newWords,
      englishNote: 'Helped with the bath. Their right arm hurts.',
      // The worry is highlighted in the caregiver's own typing.
      concerns: [{ summary: 'Pain in the right arm', noteText: 'வலது கை வலிக்கிறது' }],
    });
    expect((await db.careNote.findUniqueOrThrow({ where: { id } })).model).toBe('fake + fake');
  });

  it('keeps the new words when a service fails', async () => {
    const id = await readyNote();
    await priya.changeNote(id, { revision: 0, localNote: newWords });
    const down = tools({ writer: { name: 'x', write: broken } });
    await expect(processNote(db, down, id, true)).rejects.toThrow('down');
    expect(await priya.visitNote(visitId)).toMatchObject({
      progress: 'failed',
      localNote: newWords,
    });
    await priya.retryNote(id);
    await processNote(db, tools({ writer: armWriter }), id, false);
    expect(await priya.visitNote(visitId)).toMatchObject({
      progress: 'ready',
      localNote: newWords,
    });
  });

  it('keeps typed English, and makes the worries match it', async () => {
    const id = await readyNote();
    const before = await priya.visitNote(visitId);
    const typed = 'Helped with the bath. The client was fever.';
    const waiting = await priya.changeNote(id, { revision: 0, englishNote: typed });
    expect(waiting).toMatchObject({ progress: 'waiting', revision: 1, englishNote: typed });
    expect(api.queued).toEqual([id]);

    const write = vi.fn<NoteTools['writer']['write']>(() =>
      Promise.resolve({
        ...fieldsLeftOut,
        concerns: [
          {
            type: 'other',
            summary: 'Fever',
            quote: 'இடது கால் வலிக்கிறது',
            noteText: 'இடது கால் வலிப்பதாகச் சொன்னார்.',
            englishText: 'The client had a fever.',
          },
        ],
        englishNote: 'Helped with the bath. The client had a fever.',
        localNote: 'something else',
      }),
    );
    await processNote(db, tools({ writer: { name: 'fake', write } }), id, false);
    expect(write).toHaveBeenCalledWith(before?.transcript, 'ta-IN', { english: typed });
    expect(await priya.visitNote(visitId)).toMatchObject({
      progress: 'ready',
      transcript: before?.transcript,
      localNote: before?.localNote,
      englishNote: typed,
      concerns: [
        {
          summary: 'Fever',
          noteText: 'இடது கால் வலிப்பதாகச் சொன்னார்.',
          englishText: 'The client was fever.',
        },
      ],
    });
  });

  it('writes new English when their own words change after it', async () => {
    const id = await readyNote();
    await priya.changeNote(id, { revision: 0, englishNote: 'Typed before.' });
    await processNote(db, tools(), id, false);
    await priya.changeNote(id, { revision: 1, localNote: newWords });
    await processNote(db, tools({ writer: armWriter }), id, false);
    expect(await priya.visitNote(visitId)).toMatchObject({
      localNote: newWords,
      englishNote: 'Helped with the bath. Their right arm hurts.',
    });
  });

  it('takes typed English as the own words of an English speaker', async () => {
    const id = await readyNote();
    await db.careNote.update({ where: { id }, data: { language: 'en-US' } });
    const changed = await priya.changeNote(id, { revision: 0, englishNote: 'All went well.' });
    expect(changed).toMatchObject({ localNote: 'All went well.' });
  });

  it('refuses a version that is not the newest, and anyone else', async () => {
    const id = await readyNote();
    const change = { revision: 0, englishNote: 'All went well.' };
    const { client: anita } = await api.signIn('anita.sharma@example.com');
    expect(await statusOf(anita.changeNote(id, change))).toBe(404);
    expect(await statusOf((await office()).changeNote(id, change))).toBe(403);
    await priya.changeNote(id, change);
    await processNote(db, tools(), id, false);
    expect(await statusOf(priya.changeNote(id, change))).toBe(409);
    expect(await statusOf(priya.confirmNote(id, { revision: 0, leaveOut: [] }))).toBe(409);
    await readyNote('two');
    expect(await statusOf(priya.changeNote(id, { ...change, revision: 1 }))).toBe(409);
  });

  it('refuses an empty note, both notes at once, and endless changes', async () => {
    const id = await readyNote();
    const { changeNote } = priya;
    expect(await statusOf(changeNote(id, { revision: 0, localNote: '  ' }))).toBe(400);
    const both = { revision: 0, localNote: 'a', englishNote: 'b' };
    expect(await statusOf(changeNote(id, both))).toBe(400);
    await db.careNote.update({ where: { id }, data: { revision: CHANGES_PER_NOTE } });
    const another = { revision: CHANGES_PER_NOTE, englishNote: 'b' };
    expect(await statusOf(changeNote(id, another))).toBe(429);
  });
});

describe('saving a note for the office', () => {
  it('shows the office a draft only as a draft', async () => {
    const nina = await office();
    expect((await nina.visit(visitId)).note).toBeNull();
    const id = await readyNote();
    expect((await nina.visit(visitId)).note).toEqual({ status: 'draft' });
    expect(await statusOf(nina.noteRecording(id))).toBe(404);
    const { concerns } = await nina.reviewQueue();
    expect(concerns.map((visit) => visit.id)).not.toContain(visitId);
  });

  it('gives the office the note, the worry, the history and the recording', async () => {
    const id = await readyNote();
    const saved = await priya.confirmNote(id, { revision: 0, leaveOut: [] });
    expect(saved?.confirmedAt).toBeTruthy();

    const nina = await office();
    expect((await nina.visit(visitId)).note).toMatchObject({
      status: 'confirmed',
      id,
      language: 'ta-IN',
      transcript: saved?.transcript,
      changedNote: null,
      hasRecording: true,
      confirmedBy: 'Priya Raman',
      concerns: [
        {
          type: 'pain',
          summary: 'Pain in the left leg',
          englishText: 'Said the left leg hurts.',
        },
      ],
    });
    expect(await db.concern.findMany({ where: { noteId: id } })).toMatchObject([
      { type: 'pain', status: 'open', visitId },
    ]);
    expect((await nina.visitHistory(visitId)).entries).toContainEqual({
      type: 'note',
      at: saved?.confirmedAt,
      by: 'Priya Raman',
    });
    const heard = await nina.noteRecording(id);
    expect(heard.type).toBe('audio/mp4');
    expect(Buffer.from(await heard.arrayBuffer()).equals(Buffer.from(recording().bytes))).toBe(
      true,
    );
    expect(await statusOf(priya.noteRecording(id))).toBe(403);
  });

  it('keeps a worry that is not right away from the office', async () => {
    const id = await readyNote();
    const saved = await priya.confirmNote(id, { revision: 0, leaveOut: [0] });
    // What the AI suggested stays on record, marked as taken off.
    expect(saved?.concerns).toMatchObject([{ type: 'pain', leftOut: true }]);
    expect(await db.concern.count({ where: { noteId: id } })).toBe(0);
    expect((await (await office()).visit(visitId)).note).toMatchObject({ concerns: [] });
    const { changeInCondition } = await db.careNote.findUniqueOrThrow({ where: { id } });
    expect(changeInCondition).toBe(false);
  });

  it('saves once, and then nothing can change it', async () => {
    const id = await readyNote();
    const input = { revision: 0, leaveOut: [] };
    const [one, two] = await Promise.all([
      priya.confirmNote(id, input),
      priya.confirmNote(id, input),
    ]);
    expect(two).toEqual(one);
    expect(await db.concern.count({ where: { noteId: id } })).toBe(1);
    expect(await statusOf(priya.changeNote(id, { revision: 0, englishNote: 'x' }))).toBe(409);
    expect(await statusOf(sendOne('two'))).toBe(409);
    expect((await priya.retryNote(id))?.confirmedAt).toBe(one?.confirmedAt);
  });

  it('works after check-out, but only for the visit’s caregiver and a finished note', async () => {
    const waiting = await sendOne();
    const input = { revision: 0, leaveOut: [] };
    expect(await statusOf(priya.confirmNote(waiting, input))).toBe(409);
    await processNote(db, tools(), waiting, false);
    await db.visit.update({ where: { id: visitId }, data: { checkedOutAt: new Date() } });
    const { client: anita } = await api.signIn('anita.sharma@example.com');
    expect(await statusOf(anita.confirmNote(waiting, input))).toBe(404);
    expect(await statusOf((await office()).confirmNote(waiting, input))).toBe(403);
    expect((await priya.confirmNote(waiting, input))?.confirmedAt).toBeTruthy();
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
