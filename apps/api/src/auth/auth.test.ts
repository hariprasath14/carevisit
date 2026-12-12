import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { decodeJwt, SignJWT } from 'jose';
import { pino } from 'pino';
import { afterAll, beforeAll, beforeEach, afterEach, describe, expect, it } from 'vitest';
import {
  ApiError,
  createApiClient,
  currentUserSchema,
  sessionSchema,
  signInProblem,
  visitListSchema,
  type ApiClient,
} from '@carevisit/shared';
import { testDatabaseUrl } from '../../test/test-db';
import { createApp } from '../app';
import { createDb } from '../db';
import { seedDemo } from '../demo/seed';

const db = createDb(testDatabaseUrl());
const jwtSecret = 'a made-up secret used only by the tests';
const password = 'test-password';
// Noon in Chennai, so every visit of the demo day falls on one date.
const day = '2026-12-12';
const now = new Date(`${day}T06:30:00Z`);

let server: Server;
let baseUrl: string;

beforeAll(async () => {
  const home = { lat: 13.0418, lng: 80.2341 };
  await seedDemo(db, { now, home, timeZone: 'Asia/Kolkata', password }, true);
}, 60_000);
afterAll(() => db.$disconnect());

// A new app for each test, so the count of failed sign-ins starts at zero.
async function start(demoSignIn: boolean) {
  const app = createApp({
    logger: pino({ level: 'silent' }),
    webOrigins: [],
    db,
    jwtSecret,
    demoSignIn,
    checkHealth: () => Promise.reject(new Error('unused')),
  });
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}
beforeEach(() => start(true));
afterEach(() => {
  server.close();
});

const get = (path: string, token?: string) =>
  fetch(`${baseUrl}${path}`, token ? { headers: { Authorization: `Bearer ${token}` } } : {});

const postLogin = (body: string) =>
  fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
  });

async function signIn(email: string): Promise<{ client: ApiClient; token: string }> {
  let token: string | null = null;
  const client = createApiClient({ baseUrl, getToken: () => token, onSignedOut: () => undefined });
  const session = await client.login({ email, password });
  token = session.token;
  return { client, token };
}

describe('signing in', () => {
  it('gives a caregiver their own details and nothing secret', async () => {
    const res = await postLogin(JSON.stringify({ email: ' Priya.Raman@Example.com ', password }));
    const text = await res.text();
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(text).not.toMatch(/hash|scrypt|agencyId/i);
    const user = currentUserSchema.parse((JSON.parse(text) as { user: unknown }).user);
    expect(user).toMatchObject({
      name: 'Priya Raman',
      role: 'caregiver',
      appLanguage: 'ta',
      agency: { name: 'Sunrise Home Care' },
      caregiver: { spokenLanguage: 'ta-IN' },
    });
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    const wrong = await postLogin(
      JSON.stringify({ email: 'priya.raman@example.com', password: 'no' }),
    );
    const unknown = await postLogin(JSON.stringify({ email: 'nobody@example.com', password }));
    expect([wrong.status, unknown.status]).toEqual([401, 401]);
    expect(await wrong.text()).toBe(await unknown.text());
  });

  it('refuses a broken or incomplete request', async () => {
    expect((await postLogin('{')).status).toBe(400);
    expect((await postLogin('{}')).status).toBe(400);
  });

  it('stops after 10 wrong passwords for one email, but not for others', async () => {
    const body = JSON.stringify({ email: 'priya.raman@example.com', password: 'wrong' });
    for (let i = 0; i < 10; i++) expect((await postLogin(body)).status).toBe(401);
    expect((await postLogin(body)).status).toBe(429);
    await expect(signIn('priya.raman@example.com')).rejects.toSatisfy(
      (error) => signInProblem(error) === 'wait',
    );
    await signIn('anita.sharma@example.com');
  });
});

describe('the sign-in token', () => {
  it('is needed for personal pages', async () => {
    for (const path of ['/me', '/caregiver/visits', '/board']) {
      expect((await get(path)).status).toBe(401);
      expect((await get(path, 'made-up')).status).toBe(401);
    }
  });

  it('is refused when it is too old or signed by someone else', async () => {
    const { id } = await db.user.findFirstOrThrow({ where: { role: 'coordinator' } });
    const make = (secret: string, expires: string) =>
      new SignJWT()
        .setProtectedHeader({ alg: 'HS256' })
        .setSubject(id)
        .setIssuer('carevisit')
        .setExpirationTime(expires)
        .sign(new TextEncoder().encode(secret));
    expect((await get('/me', await make(jwtSecret, '1h'))).status).toBe(200);
    expect((await get('/me', await make(jwtSecret, '-1m'))).status).toBe(401);
    expect((await get('/me', await make(`${jwtSecret}!`, '1h'))).status).toBe(401);
  });
});

describe('staying signed in', () => {
  const hoursOf = async (login: object) => {
    const body = JSON.stringify({ email: 'nina.brooks@example.com', password, ...login });
    const { token } = (await (await postLogin(body)).json()) as { token: string };
    const { iat = 0, exp = 0 } = decodeJwt(token);
    return (exp - iat) / 3600;
  };

  it('lasts 12 hours, or 30 days when the person asks', async () => {
    expect(await hoursOf({})).toBe(12);
    expect(await hoursOf({ keepSignedIn: false })).toBe(12);
    expect(await hoursOf({ keepSignedIn: true })).toBe(30 * 24);
  });
});

describe('the demo agency', () => {
  const openDemo = () => fetch(`${baseUrl}/auth/demo`, { method: 'POST' });
  const options = async () => (await get('/auth/options')).json();

  it('opens the made-up office account without a password', async () => {
    expect(await options()).toEqual({ demo: true });
    const { user, token } = sessionSchema.parse(await (await openDemo()).json());
    expect(user).toMatchObject({ role: 'coordinator', agency: { name: 'Sunrise Home Care' } });
    expect((await get('/board', token)).status).toBe(200);
  });

  it('stays closed when it is turned off', async () => {
    server.close();
    await start(false);
    expect(await options()).toEqual({ demo: false });
    expect((await openDemo()).status).toBe(404);
  });
});

describe('each role sees only its own data', () => {
  it('shows a caregiver only their own visits', async () => {
    const { token } = await signIn('priya.raman@example.com');
    const res = await get(`/caregiver/visits?date=${day}`, token);
    const { date, visits } = visitListSchema.parse(await res.json());
    expect(date).toBe(day);
    expect(visits.map((visit) => visit.client.name)).toEqual([
      'Robert Johnson',
      'Helen Carter',
      'Samuel Lee',
      'Rosa Diaz',
    ]);
    expect(new Set(visits.map((visit) => visit.caregiver.name))).toEqual(new Set(['Priya Raman']));
  });

  it('shows the office the whole agency, and no other agency', async () => {
    const other = await db.agency.create({ data: { name: 'Other', timeZone: 'Asia/Kolkata' } });
    const client = await db.client.create({
      data: { agencyId: other.id, name: 'X', address: 'X', lat: 1, lng: 1, careTasks: [] },
    });
    const caregiver = await db.caregiver.create({
      data: { agencyId: other.id, name: 'X', phone: 'X', preferredLanguage: 'en-US' },
    });
    await db.visit.create({
      data: {
        agencyId: other.id,
        clientId: client.id,
        caregiverId: caregiver.id,
        serviceType: 'personal_care',
        scheduledStart: now,
        scheduledEnd: new Date(now.getTime() + 3_600_000),
      },
    });

    const { token } = await signIn('nina.brooks@example.com');
    const res = await get(`/board?date=${day}`, token);
    const { visits } = visitListSchema.parse(await res.json());
    expect(visits).toHaveLength(20);
    expect(visits.some((visit) => visit.client.name === 'X')).toBe(false);
  });

  it('keeps each role out of the other role’s pages', async () => {
    const caregiver = await signIn('priya.raman@example.com');
    const office = await signIn('nina.brooks@example.com');
    expect((await get('/board', caregiver.token)).status).toBe(403);
    expect((await get('/caregiver/visits', office.token)).status).toBe(403);
  });

  it('uses the agency’s own midnight to decide the day', async () => {
    const visit = await db.visit.findFirstOrThrow({
      where: { caregiver: { name: 'Sunita Rao' } },
      orderBy: { scheduledStart: 'asc' },
    });
    // 00:30 on 20 December in Chennai is still 19 December in UTC.
    await db.visit.update({
      where: { id: visit.id },
      data: {
        scheduledStart: new Date('2026-12-19T19:00:00Z'),
        scheduledEnd: new Date('2026-12-19T20:00:00Z'),
      },
    });
    const { token } = await signIn('sunita.rao@example.com');
    const on = async (date: string) =>
      visitListSchema.parse(await (await get(`/caregiver/visits?date=${date}`, token)).json())
        .visits;
    expect(await on('2026-12-19')).toHaveLength(0);
    expect(await on('2026-12-20')).toHaveLength(1);
  });

  it('refuses a date that does not exist', async () => {
    const { token } = await signIn('priya.raman@example.com');
    expect((await get('/caregiver/visits?date=2026-02-30', token)).status).toBe(400);
  });
});

describe('app language', () => {
  it('is saved on the account', async () => {
    const { client } = await signIn('david.kim@example.com');
    expect((await client.updateMe({ appLanguage: 'hi' })).appLanguage).toBe('hi');
    expect((await client.me()).appLanguage).toBe('hi');
  });

  it('refuses a language the app does not have', async () => {
    const { token } = await signIn('david.kim@example.com');
    const res = await fetch(`${baseUrl}/me`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ appLanguage: 'fr', role: 'coordinator' }),
    });
    expect(res.status).toBe(400);
  });
});

it('tells the app when the API cannot be reached', async () => {
  const client = createApiClient({
    baseUrl: 'http://127.0.0.1:1',
    getToken: () => null,
    onSignedOut: () => undefined,
  });
  const error: unknown = await client.me().catch((reason: unknown) => reason);
  expect(error).toBeInstanceOf(ApiError);
  expect(signInProblem(error)).toBe('offline');
});
