import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ApiError, type ApiClient } from '@carevisit/shared';
import { startTestApi, testPassword, type TestApi } from '../../test/test-app';
import { testDatabaseUrl } from '../../test/test-db';
import { createDb } from '../db';
import { seedDemo } from '../demo/seed';

const db = createDb(testDatabaseUrl());
const home = { lat: 13.0418, lng: 80.2341 };
let api: TestApi;
let nina: ApiClient;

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
  nina = (await api.signIn('nina.brooks@example.com')).client;
}, 60_000);

const noteOf = (client: string) =>
  db.careNote.findFirstOrThrow({
    where: { visit: { client: { name: client } } },
    include: { concerns: true },
  });
const waiting = async () => (await nina.reviewQueue()).concerns.map(({ client }) => client.name);
const statusOf = (request: Promise<unknown>) =>
  request.then(
    () => 200,
    (error: unknown) => (error instanceof ApiError ? error.status : error),
  );

describe('new concerns', () => {
  it('lists each note once, the newest first, whatever the visit’s status is', async () => {
    const { concerns } = await nina.reviewQueue();
    expect(concerns.map(({ client, status }) => [client.name, status])).toEqual([
      ['Nancy Ortiz', 'done'],
      ['Robert Johnson', 'done'],
    ]);
    expect(concerns[0]?.note).toMatchObject({
      hasNewConcerns: true,
      concerns: [{ summary: 'Ate very little' }, { summary: 'Confused about the day' }],
    });
  });

  it('are only for the office', async () => {
    const priya = (await api.signIn('priya.raman@example.com')).client;
    const { id } = await noteOf('Robert Johnson');
    expect(await statusOf(priya.seeConcerns(id, { nextStep: null }))).toBe(403);
  });
});

describe('marking concerns as seen', () => {
  it('settles the whole note and keeps who, what, when and the next step', async () => {
    const { id, visitId } = await noteOf('Nancy Ortiz');
    const visit = await nina.seeConcerns(id, { nextStep: '  Call the family ' });
    expect(visit).toMatchObject({ id: visitId, status: 'done', note: { hasNewConcerns: false } });
    expect(await waiting()).toEqual(['Robert Johnson']);

    const { concerns } = await noteOf('Nancy Ortiz');
    expect(concerns).toHaveLength(2);
    for (const concern of concerns) {
      expect(concern).toMatchObject({ status: 'acknowledged', followUp: 'Call the family' });
    }
    expect(await db.auditLog.findFirstOrThrow({ include: { actor: true } })).toMatchObject({
      entityId: visitId,
      action: 'concerns_seen',
      before: { status: 'open' },
      after: { status: 'acknowledged', nextStep: 'Call the family' },
      actor: { name: 'Nina Brooks' },
    });
    expect((await nina.visitHistory(visitId)).entries.at(-1)).toMatchObject({
      type: 'concerns_seen',
      by: 'Nina Brooks',
      concerns: ['Ate very little', 'Confused about the day'],
      nextStep: 'Call the family',
    });
  });

  it('works without a next step, but not with an empty one', async () => {
    const { id, visitId } = await noteOf('Robert Johnson');
    expect(await statusOf(nina.seeConcerns(id, { nextStep: '  ' }))).toBe(400);
    await nina.seeConcerns(id, { nextStep: null });
    expect((await nina.visitHistory(visitId)).entries.at(-1)).toMatchObject({ nextStep: null });
  });

  it('is saved once when two people press at the same time', async () => {
    const { id } = await noteOf('Robert Johnson');
    const karen = (await api.signIn('karen.wells@example.com')).client;
    const answers = await Promise.all([
      statusOf(nina.seeConcerns(id, { nextStep: 'Tell the nurse' })),
      statusOf(karen.seeConcerns(id, { nextStep: null })),
    ]);
    expect(answers.sort()).toEqual([200, 409]);
    expect(await db.auditLog.count()).toBe(1);
  });

  it('has nothing to do for a note without concerns, or a draft', async () => {
    const { id } = await noteOf('George Miller');
    expect(await statusOf(nina.seeConcerns(id, { nextStep: null }))).toBe(409);
    const draft = await noteOf('Robert Johnson');
    await db.careNote.update({
      where: { id: draft.id },
      data: { status: 'draft', confirmedAt: null, confirmedById: null },
    });
    expect(await statusOf(nina.seeConcerns(draft.id, { nextStep: null }))).toBe(404);
  });

  it('cannot reach another agency', async () => {
    const { id } = await noteOf('Robert Johnson');
    const other = await db.agency.create({ data: { name: 'Other', timeZone: 'UTC' } });
    const { client } = await api.signIn('karen.wells@example.com');
    await db.user.update({
      where: { email: 'karen.wells@example.com' },
      data: { agencyId: other.id },
    });
    expect((await client.reviewQueue()).concerns).toEqual([]);
    expect(await statusOf(client.seeConcerns(id, { nextStep: null }))).toBe(404);
  });
});
