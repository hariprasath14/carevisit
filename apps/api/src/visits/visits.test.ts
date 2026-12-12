import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addDays, ApiError, todayIn, type ApiClient, type VisitSummary } from '@carevisit/shared';
import { startTestApi, testPassword, type TestApi } from '../../test/test-app';
import { testDatabaseUrl } from '../../test/test-db';
import { createDb } from '../db';
import { seedDemo } from '../demo/seed';

const db = createDb(testDatabaseUrl());
const timeZone = 'Asia/Kolkata';
// The demo visits are set around the moment they are made, so the API sees them as "now".
const now = new Date();
let api: TestApi;

beforeAll(async () => {
  const home = { lat: 13.0418, lng: 80.2341 };
  await seedDemo(db, { now, home, timeZone, password: testPassword }, true);
  api = await startTestApi(db);
}, 60_000);
afterAll(async () => {
  api.close();
  await db.$disconnect();
});

/** The demo visit today for one client. Tomorrow's copy of the plan has not started. */
async function visitOf(client: string): Promise<string> {
  const visit = await db.visit.findFirstOrThrow({
    where: { client: { name: client } },
    orderBy: { scheduledStart: 'asc' },
  });
  return visit.id;
}

const statusOf = (request: Promise<unknown>) =>
  request.then(
    () => 200,
    (error: unknown) => (error instanceof ApiError ? error.status : error),
  );

describe('one visit', () => {
  it('shows the caregiver what they need at the door', async () => {
    const { client } = await api.signIn('priya.raman@example.com');
    const visit = await client.visit(await visitOf('Robert Johnson'));
    expect(visit).toMatchObject({
      status: 'done',
      serviceType: 'personal_care',
      client: {
        name: 'Robert Johnson',
        address: '214 Maple Street',
        lat: expect.closeTo(13.0418, 2) as number,
        fenceRadiusM: 150,
      },
    });
    expect(visit.client.goodToKnow).toContain('Knock loudly');
    expect(visit.checkedInAt).not.toBeNull();
    expect(visit.tasks.map((task) => [task.key, task.done])).toEqual([
      ['bath', true],
      ['meal', true],
      ['walk', true],
      ['medicine', false],
    ]);
  });

  it('is hidden from other caregivers and open to the office', async () => {
    const id = await visitOf('Robert Johnson');
    const other = await api.signIn('anita.sharma@example.com');
    const office = await api.signIn('nina.brooks@example.com');
    expect(await statusOf(other.client.visit(id))).toBe(404);
    expect((await office.client.visit(id)).client.name).toBe('Robert Johnson');
  });

  it('refuses an ID that is not one', async () => {
    const { client } = await api.signIn('priya.raman@example.com');
    expect(await statusOf(client.visit('1'))).toBe(400);
  });

  it('works the status out fresh', async () => {
    const { client } = await api.signIn('priya.raman@example.com');
    const id = await visitOf('Helen Carter');
    const { scheduledStart, scheduledEnd } = await db.visit.findUniqueOrThrow({ where: { id } });
    const late = new Date(Date.now() - 20 * 60_000);
    await db.visit.update({
      where: { id },
      data: { scheduledStart: late, scheduledEnd: new Date(Date.now() + 40 * 60_000) },
    });
    const visit: VisitSummary = await client.visit(id);
    expect(visit.status).toBe('late');
    await db.visit.update({ where: { id }, data: { scheduledStart, scheduledEnd } });
  });
});

describe('the office board', () => {
  /** Asks for the visit's own day, because close to midnight that may not be today. */
  const onBoard = async (client: ApiClient, name: string) => {
    const id = await visitOf(name);
    const { scheduledStart } = await db.visit.findUniqueOrThrow({ where: { id } });
    const { visits } = await client.board({ date: todayIn(timeZone, scheduledStart) });
    return visits.find((visit) => visit.id === id);
  };

  it('shows where each visit is, who to call and what needs a look', async () => {
    const { client } = await api.signIn('nina.brooks@example.com');
    const robert = await onBoard(client, 'Robert Johnson');
    expect(robert).toMatchObject({ status: 'done', problems: [] });
    expect(robert?.client.lat).toBeCloseTo(13.0418, 2);
    const clara = await onBoard(client, 'Clara Boyd');
    expect(clara).toMatchObject({
      status: 'in_progress',
      checkedOutAt: null,
      problems: ['missing_check_out'],
    });
    expect(clara?.caregiver.phone).toMatch(/555/);
    expect(clara?.caregiver.photo).toBeNull();
    expect(clara?.client.photo).toBeNull();
    expect(robert?.client.photo).toBe('/clients/robert-johnson.jpg');
    expect(robert?.caregiver.photo).toBe('/caregivers/priya-raman.jpg');
  });

  it('notices a forgotten check-out by itself', async () => {
    const { client } = await api.signIn('nina.brooks@example.com');
    const id = await visitOf('Ruth Cohen');
    const problems = async () => (await onBoard(client, 'Ruth Cohen'))?.problems;
    const { scheduledEnd } = await db.visit.findUniqueOrThrow({ where: { id } });

    expect(await problems()).toEqual([]);
    await db.visit.update({
      where: { id },
      data: { scheduledEnd: new Date(Date.now() - 31 * 60_000) },
    });
    expect(await problems()).toEqual(['missing_check_out']);
    await db.visit.update({ where: { id }, data: { scheduledEnd } });
  });

  it('shows another day, and only to the office', async () => {
    const { client } = await api.signIn('nina.brooks@example.com');
    const tomorrow = addDays((await client.board()).date, 1);
    const board = await client.board({ date: tomorrow });
    expect(board.date).toBe(tomorrow);
    expect(board.visits.every((visit) => visit.status === 'scheduled')).toBe(true);

    const priya = await api.signIn('priya.raman@example.com');
    expect(await statusOf(priya.client.board())).toBe(403);
  });
});

describe('ticking a task', () => {
  it('is saved with its time, and ticking again keeps that time', async () => {
    const { client } = await api.signIn('anita.sharma@example.com');
    const id = await visitOf('Ruth Cohen');
    const meal = (await client.visit(id)).tasks[1];
    if (!meal) throw new Error('The demo visit has no second task');
    const saved = () => db.visitTask.findUniqueOrThrow({ where: { id: meal.id } });

    expect(meal.done).toBe(false);
    expect((await client.setTask(id, meal.id, true)).done).toBe(true);
    const first = await saved();
    expect(first.doneAt).not.toBeNull();
    await client.setTask(id, meal.id, true);
    expect((await saved()).doneAt).toEqual(first.doneAt);
    expect((await client.visit(id)).tasks[1]?.done).toBe(true);

    await client.setTask(id, meal.id, false);
    expect(await saved()).toMatchObject({ done: false, doneAt: null });
  });

  it('works only between check-in and check-out', async () => {
    const { client } = await api.signIn('priya.raman@example.com');
    for (const name of ['Robert Johnson', 'Samuel Lee']) {
      const id = await visitOf(name);
      const task = (await client.visit(id)).tasks[3];
      if (!task) throw new Error('The demo visit has no fourth task');
      expect(await statusOf(client.setTask(id, task.id, true))).toBe(409);
    }
  });

  it('is only for the visit’s own caregiver', async () => {
    const id = await visitOf('Ruth Cohen');
    const anita = await api.signIn('anita.sharma@example.com');
    const task = (await anita.client.visit(id)).tasks[2];
    if (!task) throw new Error('The demo visit has no third task');

    const priya = await api.signIn('priya.raman@example.com');
    const office = await api.signIn('nina.brooks@example.com');
    expect(await statusOf(priya.client.setTask(id, task.id, true))).toBe(404);
    expect(await statusOf(office.client.setTask(id, task.id, true))).toBe(403);
    // A task must belong to the visit in the address.
    const robert = await visitOf('Robert Johnson');
    expect(await statusOf(priya.client.setTask(robert, task.id, true))).toBe(404);
    expect((await db.visitTask.findUniqueOrThrow({ where: { id: task.id } })).done).toBe(false);
  });
});
