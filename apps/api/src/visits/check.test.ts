import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ApiError, reasonNeeded, type ApiClient, type CheckInput } from '@carevisit/shared';
import { startTestApi, testPassword, type TestApi } from '../../test/test-app';
import { testDatabaseUrl } from '../../test/test-db';
import { createDb } from '../db';
import { seedDemo } from '../demo/seed';

const db = createDb(testDatabaseUrl());
const home = { lat: 13.0418, lng: 80.2341 };
const MINUTE = 60_000;
let api: TestApi;
let priya: ApiClient;
/** Priya's visit to Helen, about to start. */
let visitId: string;
let door: { lat: number; lng: number };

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
  priya = (await api.signIn('priya.raman@example.com')).client;
  const visit = await db.visit.findFirstOrThrow({
    where: { client: { name: 'Helen Carter' } },
    orderBy: { scheduledStart: 'asc' },
    include: { client: true },
  });
  visitId = visit.id;
  door = { lat: visit.client.lat, lng: visit.client.lng };
}, 60_000);

/** A reading this many metres north of the door. */
const reading = (metres: number, more: Partial<CheckInput> = {}): CheckInput => ({
  lat: door.lat + metres / 111_320,
  lng: door.lng,
  accuracyM: 12,
  deviceTime: new Date().toISOString(),
  ...more,
});

/** Moves the visit so that it was planned to start this many minutes ago. */
const startedAgo = (minutes: number) =>
  db.visit.update({
    where: { id: visitId },
    data: {
      scheduledStart: new Date(Date.now() - minutes * MINUTE),
      scheduledEnd: new Date(Date.now() + (60 - minutes) * MINUTE),
    },
  });

const saved = () =>
  db.visit.findUniqueOrThrow({
    where: { id: visitId },
    include: { events: { orderBy: { serverTime: 'asc' } }, exceptions: true },
  });

async function refusal(request: Promise<unknown>): Promise<ApiError> {
  const error: unknown = await request.then(
    () => null,
    (reason: unknown) => reason,
  );
  if (!(error instanceof ApiError)) throw new Error('Expected the API to refuse');
  return error;
}

describe('checking in', () => {
  it('works at the door and opens the tasks', async () => {
    // The phone's clock is an hour wrong. The server's clock counts.
    const deviceTime = new Date(Date.now() - 60 * MINUTE).toISOString();
    const { event, visit } = await priya.checkIn(visitId, reading(40, { deviceTime }));
    expect(event.insideFence).toBe(true);
    expect(event.distanceM).toBeGreaterThan(38);
    expect(event.distanceM).toBeLessThan(42);
    expect(visit).toMatchObject({ status: 'in_progress', reasonSent: false });
    expect(Math.abs(Date.parse(visit.checkedInAt ?? '') - Date.now())).toBeLessThan(MINUTE);

    const row = await saved();
    expect(row).toMatchObject({ status: 'in_progress', exceptions: [] });
    expect(row.events[0]?.deviceTime.toISOString()).toBe(deviceTime);

    const task = visit.tasks[0];
    if (!task) throw new Error('The visit has no tasks');
    expect((await priya.setTask(visitId, task.id, true)).done).toBe(true);
  });

  it('asks why when the caregiver is far away, and saves nothing until then', async () => {
    const error = await refusal(priya.checkIn(visitId, reading(620)));
    expect(error.status).toBe(422);
    const needed = reasonNeeded(error);
    expect(needed).toMatchObject({ insideFence: false, minutesLate: null });
    expect(Math.round((needed?.distanceM ?? 0) / 10)).toBe(62);
    expect(await saved()).toMatchObject({ checkedInAt: null, events: [], exceptions: [] });

    const why = { reasonCode: 'client_elsewhere', reasonComment: ' At the clinic ' } as const;
    const { visit } = await priya.checkIn(visitId, reading(620, why));
    expect(visit).toMatchObject({ status: 'in_progress', reasonSent: true });
    const row = await saved();
    expect(row.events[0]).toMatchObject({
      insideFence: false,
      reasonCode: 'client_elsewhere',
      reasonComment: 'At the clinic',
    });
    expect(row.exceptions.map((one) => one.type)).toEqual(['outside_fence']);
  });

  it('asks why after 10 minutes, not before', async () => {
    await startedAgo(25);
    const needed = reasonNeeded(await refusal(priya.checkIn(visitId, reading(10))));
    expect(needed).toMatchObject({ insideFence: true, minutesLate: 25 });
    await startedAgo(9);
    await priya.checkIn(visitId, reading(10));
    expect((await saved()).exceptions).toEqual([]);
  });

  it('flags late and far together', async () => {
    await startedAgo(25);
    await priya.checkIn(visitId, reading(620, { reasonCode: 'transport_delay' }));
    const types = (await saved()).exceptions.map((one) => one.type).sort();
    expect(types).toEqual(['late_check_in', 'outside_fence']);
  });

  it('flags a weak reading without asking why', async () => {
    const { visit } = await priya.checkIn(visitId, reading(10, { accuracyM: 400 }));
    expect(visit.reasonSent).toBe(false);
    expect((await saved()).exceptions.map((one) => one.type)).toEqual(['weak_gps']);
  });

  it('drops a reason that was not needed', async () => {
    await priya.checkIn(visitId, reading(10, { reasonCode: 'other', reasonComment: 'x' }));
    expect((await saved()).events[0]).toMatchObject({ reasonCode: null, reasonComment: null });
  });

  it('saves one check-in for two taps', async () => {
    const [first, second] = await Promise.all([
      priya.checkIn(visitId, reading(10)),
      priya.checkIn(visitId, reading(10)),
    ]);
    expect(second.event).toEqual(first.event);
    expect((await saved()).events).toHaveLength(1);
  });

  it('is closed long before the start and after the end', async () => {
    await startedAgo(-90);
    expect((await refusal(priya.checkIn(visitId, reading(10)))).status).toBe(409);
    await startedAgo(61);
    expect((await refusal(priya.checkIn(visitId, reading(10)))).status).toBe(409);
  });

  it('is only for the visit’s own caregiver', async () => {
    const anita = (await api.signIn('anita.sharma@example.com')).client;
    const office = (await api.signIn('nina.brooks@example.com')).client;
    expect((await refusal(anita.checkIn(visitId, reading(10)))).status).toBe(404);
    expect((await refusal(office.checkIn(visitId, reading(10)))).status).toBe(403);
  });

  it('refuses a position that is not on the map', async () => {
    expect((await refusal(priya.checkIn(visitId, reading(10, { lat: 91 })))).status).toBe(400);
    expect((await refusal(priya.checkIn(visitId, reading(10, { accuracyM: -1 })))).status).toBe(
      400,
    );
  });
});

describe('checking out', () => {
  it('needs a check-in first', async () => {
    expect((await refusal(priya.checkOut(visitId, reading(10)))).status).toBe(409);
  });

  it('finishes the visit', async () => {
    await priya.checkIn(visitId, reading(10));
    const { visit } = await priya.checkOut(visitId, reading(20));
    expect(visit.status).toBe('done');
    expect(visit.checkedOutAt).not.toBeNull();
    const again = await priya.checkOut(visitId, reading(20));
    expect(again.visit.checkedOutAt).toBe(visit.checkedOutAt);
    expect(await saved()).toMatchObject({ status: 'done', exceptions: [] });

    const task = visit.tasks[0];
    if (!task) throw new Error('The visit has no tasks');
    expect((await refusal(priya.setTask(visitId, task.id, true))).status).toBe(409);
  });

  it('asks why when far away, and leaves the visit for the office to review', async () => {
    await priya.checkIn(visitId, reading(10));
    const needed = reasonNeeded(await refusal(priya.checkOut(visitId, reading(620))));
    expect(needed).toMatchObject({ insideFence: false, minutesLate: null });
    const { visit } = await priya.checkOut(visitId, reading(620, { reasonCode: 'gps_wrong' }));
    expect(visit).toMatchObject({ status: 'exception', reasonSent: true });
    expect((await saved()).status).toBe('exception');
  });

  it('does not open the same problem twice', async () => {
    await priya.checkIn(visitId, reading(620, { reasonCode: 'address_wrong' }));
    await priya.checkOut(visitId, reading(620, { reasonCode: 'address_wrong' }));
    expect((await saved()).exceptions).toHaveLength(1);
  });
});
