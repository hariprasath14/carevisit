import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pino } from 'pino';
import { createApiClient, type ApiClient } from '@carevisit/shared';
import { createApp } from '../src/app';
import type { Db } from '../src/db';
import { createFolderStore } from '../src/notes/audio-store';

/** Recordings sent during the tests. */
export const testAudio = createFolderStore(join(tmpdir(), 'carevisit-test-audio'));

export const testSecret = 'a made-up secret used only by the tests';
export const testPassword = 'test-password';

export interface TestApi {
  baseUrl: string;
  /** The notes waiting to be worked on. Tests do that themselves, with `processNote`. */
  queued: string[];
  /** Signs a demo account in and returns a client that uses its token. */
  signIn: (email: string) => Promise<{ client: ApiClient; token: string }>;
  close: () => void;
}

/** Runs the real API on a free port, with the test database behind it. */
export async function startTestApi(db: Db, { demoSignIn = true } = {}): Promise<TestApi> {
  const queued: string[] = [];
  const app = createApp({
    logger: pino({ level: 'silent' }),
    webOrigins: [],
    db,
    jwtSecret: testSecret,
    demoSignIn,
    notes: {
      audio: testAudio,
      addToQueue: (_tx, noteId) => {
        queued.push(noteId);
        return Promise.resolve();
      },
    },
    checkHealth: () => Promise.reject(new Error('unused')),
  });
  const server: Server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return {
    baseUrl,
    queued,
    signIn: async (email) => {
      let token = '';
      const client = createApiClient({
        baseUrl,
        getToken: () => token || null,
        onSignedOut: () => undefined,
      });
      token = (await client.login({ email, password: testPassword })).token;
      return { client, token };
    },
    close: () => {
      server.close();
    },
  };
}
