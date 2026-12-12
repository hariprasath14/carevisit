import { fromPrisma, PgBoss } from 'pg-boss';
import type { Logger } from 'pino';
import type { Db } from '../db';
import type { Prisma } from '../generated/prisma/client';
import { HttpError } from '../http-error';
import { processNote, type NoteTools } from './process';

/** Puts a note in line to be worked on, as part of the transaction that saves it. */
export type AddToQueue = (tx: Prisma.TransactionClient, noteId: string) => Promise<void>;

const QUEUE = 'care-note';
const RETRIES = 3;

interface NoteJob {
  noteId: string;
}

export interface NoteQueue {
  add: AddToQueue;
  stop: () => Promise<void>;
}

/** Starts the background work: one note after another, kept in our own Postgres. */
export async function startNoteQueue(
  databaseUrl: string,
  db: Db,
  tools: NoteTools,
  logger: Logger,
): Promise<NoteQueue> {
  const boss = new PgBoss({ connectionString: databaseUrl, max: 3, schedule: false });
  boss.on('error', (error) => {
    logger.error({ err: error }, 'The note queue has a problem');
  });
  await boss.start();
  // "exclusive" with the note's ID as the key: one job at a time for each note.
  await boss.createQueue(QUEUE, {
    policy: 'exclusive',
    retryLimit: RETRIES,
    retryDelay: 4,
    retryBackoff: true,
    expireInSeconds: 180,
  });
  await boss.work<NoteJob>(QUEUE, { pollingIntervalSeconds: 1 }, async (jobs) => {
    for (const { data, retryCount } of jobs) {
      try {
        await processNote(db, tools, data.noteId, retryCount >= RETRIES);
      } catch (error) {
        logger.warn({ err: error, noteId: data.noteId, retryCount }, 'A note could not be written');
        throw error;
      }
    }
  });

  return {
    add: async (tx, noteId) => {
      const job = await boss.send(QUEUE, { noteId }, { singletonKey: noteId, db: fromPrisma(tx) });
      // The last job for this note is still ending. Nothing is saved, so it can be sent again.
      if (!job) throw new HttpError(409, 'This note is still being written');
    },
    stop: () => boss.stop({ graceful: true, timeout: 10_000 }),
  };
}
