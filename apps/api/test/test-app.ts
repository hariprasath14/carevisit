import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { pino } from 'pino';
import { createApiClient, type ApiClient } from '@carevisit/shared';
import { createApp } from '../src/app';
import type { Db } from '../src/db';

export const testSecret = 'a made-up secret used only by the tests';
export const testPassword = 'test-password';

export interface TestApi {
  baseUrl: string;
  /** Signs a demo account in and returns a client that uses its token. */
  signIn: (email: string) => Promise<{ client: ApiClient; token: string }>;
  close: () => void;
}

/** Runs the real API on a free port, with the test database behind it. */
export async function startTestApi(db: Db, { demoSignIn = true } = {}): Promise<TestApi> {
  const app = createApp({
    logger: pino({ level: 'silent' }),
    webOrigins: [],
    db,
    jwtSecret: testSecret,
    demoSignIn,
    checkHealth: () => Promise.reject(new Error('unused')),
  });
  const server: Server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return {
    baseUrl,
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
