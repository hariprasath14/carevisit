import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { pino } from 'pino';
import { afterEach, describe, expect, it } from 'vitest';
import { healthSchema, type Health } from '@carevisit/shared';
import { testAudio } from '../test/test-app';
import { testDatabaseUrl } from '../test/test-db';
import { createApp } from './app';
import { createDb } from './db';

// Connects only when a request needs it, which none of these do.
const db = createDb(testDatabaseUrl());

let server: Server | undefined;

async function start(checkHealth: () => Promise<Health>): Promise<string> {
  const app = createApp({
    logger: pino({ level: 'silent' }),
    webOrigins: ['http://localhost:5173'],
    db,
    jwtSecret: 'a made-up secret used only by the tests',
    demoSignIn: false,
    notes: { audio: testAudio, addToQueue: () => Promise.resolve() },
    checkHealth,
  });
  const running = app.listen(0);
  server = running;
  await new Promise((resolve) => running.once('listening', resolve));
  return `http://127.0.0.1:${(running.address() as AddressInfo).port}`;
}

afterEach(() => {
  server?.close();
});

describe('GET /health', () => {
  it('reports ok when the database answers', async () => {
    const url = await start(() =>
      Promise.resolve({ status: 'ok', database: 'ok', postgis: '3.5.0' }),
    );
    const res = await fetch(`${url}/health`);
    expect(res.status).toBe(200);
    expect(healthSchema.parse(await res.json()).postgis).toBe('3.5.0');
  });

  it('reports 503 without leaking the error when the database is down', async () => {
    const url = await start(() => Promise.reject(new Error('password wrong for user carevisit')));
    const res = await fetch(`${url}/health`);
    const body = await res.text();
    expect(res.status).toBe(503);
    expect(healthSchema.parse(JSON.parse(body)).database).toBe('down');
    expect(body).not.toContain('password');
  });
});

it('lets the dashboard show a picture from its own address', async () => {
  const url = await start(() => Promise.reject(new Error('unused')));
  const res = await fetch(`${url}/photos/clients/robert-johnson.jpg`);
  await res.arrayBuffer();
  expect(res.status).toBe(200);
  expect(res.headers.get('content-type')).toBe('image/jpeg');
  expect(res.headers.get('cross-origin-resource-policy')).toBe('cross-origin');
});

it('answers unknown addresses with a JSON 404', async () => {
  const url = await start(() => Promise.reject(new Error('unused')));
  const res = await fetch(`${url}/nope`);
  expect(res.status).toBe(404);
  expect(await res.json()).toEqual({ error: 'Not found' });
});
