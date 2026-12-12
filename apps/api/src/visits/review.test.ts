import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ApiError, type ApiClient, type ApproveVisit } from '@carevisit/shared';
import { startTestApi, testPassword, type TestApi } from '../../test/test-app';
import { testDatabaseUrl } from '../../test/test-db';
import { createDb } from '../db';
import { seedDemo } from '../demo/seed';

const db = createDb(testDatabaseUrl());
const home = { lat: 13.0418, lng: 80.2341 };
const MINUTE = 60_000;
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

/** The demo visit today for one client. */
const visitOf = (client: string) =>
  db.visit.findFirstOrThrow({
    where: { client: { name: client } },
    orderBy: { scheduledStart: 'asc' },
    include: { events: { orderBy: { serverTime: 'asc' } }, exceptions: true },
  });

const far: ApproveVisit = { reason: 'Family confirmed by phone', problems: ['outside_fence'] };
const forgotten: ApproveVisit = { reason: 'Client told us', problems: ['missing_check_out'] };
const inQueue = async () => (await nina.reviewQueue()).visits.map(({ client }) => client.name);
const statusOf = (request: Promise<unknown>) =>
  request.then(
    () => 200,
    (error: unknown) => (error instanceof ApiError ? error.status : error),
  );

describe('the review queue', () => {
  it('holds every visit with a problem, oldest first', async () => {
    const { visits } = await nina.reviewQueue();
    expect(visits.map(({ client, problems }) => [client.name, problems])).toEqual([
      ['Clara Boyd', ['missing_check_out']],
      ['Dorothy Evans', ['late_check_in']],
      ['Arthur Bell', ['outside_fence']],
    ]);
    expect(visits[2]?.checks[0]).toMatchObject({ insideFence: false, type: 'check_in' });
  });

  it('keeps problems of earlier days, and notices a forgotten check-out by itself', async () => {
    const { id } = await visitOf('Ruth Cohen');
    const yesterday = Date.now() - 24 * 60 * MINUTE;
    await db.visit.update({
      where: { id },
      data: {
        scheduledStart: new Date(yesterday),
        scheduledEnd: new Date(yesterday + 60 * MINUTE),
        checkedInAt: new Date(yesterday),
      },
    });
    const first = (await nina.reviewQueue()).visits[0];
    expect(first).toMatchObject({ id, problems: ['missing_check_out'] });
  });

  it('is only for the office', async () => {
    const priya = (await api.signIn('priya.raman@example.com')).client;
    const { id } = await visitOf('Robert Johnson');
    expect(await statusOf(priya.reviewQueue())).toBe(403);
    expect(await statusOf(priya.approveVisit(id, far))).toBe(403);
    expect(await statusOf(priya.visitHistory(id))).toBe(403);
  });
});

describe('approving a visit', () => {
  it('settles the problem and keeps who, what, when and why', async () => {
    const before = await visitOf('Arthur Bell');
    const visit = await nina.approveVisit(before.id, far);
    expect(visit).toMatchObject({ status: 'done', problems: [] });
    expect(await inQueue()).not.toContain('Arthur Bell');

    const after = await visitOf('Arthur Bell');
    expect(after.status).toBe('done');
    expect(after.checkedInAt).toEqual(before.checkedInAt);
    expect(after.exceptions).toHaveLength(1);
    expect(after.exceptions[0]).toMatchObject({ status: 'resolved', resolutionNote: far.reason });

    const log = await db.auditLog.findFirstOrThrow({ include: { actor: true } });
    expect(log).toMatchObject({
      entity: 'visit',
      entityId: before.id,
      action: 'approved',
      reason: far.reason,
      before: { status: 'exception', problems: ['outside_fence'] },
      after: { status: 'done', problems: [] },
      actor: { name: 'Nina Brooks' },
    });
  });

  it('corrects the times, but never what the phone recorded', async () => {
    const before = await visitOf('Dorothy Evans');
    const checkedInAt = before.scheduledStart.toISOString();
    const visit = await nina.approveVisit(before.id, {
      reason: 'Client saw her arrive',
      problems: ['late_check_in'],
      checkedInAt,
    });
    expect(visit).toMatchObject({ status: 'done', checkedInAt });
    expect(visit.checkedOutAt).toBe(before.checkedOutAt?.toISOString());
    expect((await visitOf('Dorothy Evans')).events).toEqual(before.events);

    const { entries } = await nina.visitHistory(before.id);
    expect(entries.map(({ type, by }) => [type, by])).toEqual([
      ['check_in', 'Maria Lopez'],
      ['note', 'Maria Lopez'],
      ['check_out', 'Maria Lopez'],
      ['approved', 'Nina Brooks'],
    ]);
    expect(entries[3]).toMatchObject({
      reason: 'Client saw her arrive',
      before: { checkedInAt: before.checkedInAt?.toISOString() },
      after: { checkedInAt },
    });
  });

  it('needs an end time when the caregiver never checked out', async () => {
    const { id, scheduledEnd } = await visitOf('Clara Boyd');
    expect(await statusOf(nina.approveVisit(id, forgotten))).toBe(400);
    const checkedOutAt = scheduledEnd.toISOString();
    const visit = await nina.approveVisit(id, { ...forgotten, checkedOutAt });
    expect(visit).toMatchObject({ status: 'done', checkedOutAt, problems: [] });

    // The caregiver remembers later. Their tap must not change what the office saved.
    const leela = (await api.signIn('leela.nair@example.com')).client;
    const reading = { ...home, accuracyM: 10, deviceTime: new Date().toISOString() };
    expect(await statusOf(leela.checkOut(id, reading))).toBe(409);
    expect((await nina.visit(id)).checkedOutAt).toBe(checkedOutAt);
  });

  it('saves a worked-out missing check-out as a settled problem', async () => {
    const { id } = await visitOf('Ruth Cohen');
    const scheduledEnd = new Date(Date.now() - 31 * MINUTE);
    await db.visit.update({ where: { id }, data: { scheduledEnd } });
    await nina.approveVisit(id, { ...forgotten, checkedOutAt: scheduledEnd.toISOString() });
    const { exceptions } = await visitOf('Ruth Cohen');
    expect(exceptions).toHaveLength(1);
    expect(exceptions[0]).toMatchObject({ type: 'missing_check_out', status: 'resolved' });
  });

  it('keeps a visit under way when the caregiver is still there', async () => {
    const { id, scheduledStart } = await visitOf('Ruth Cohen');
    const { agencyId } = await db.visit.findUniqueOrThrow({ where: { id } });
    await db.visitException.create({ data: { agencyId, visitId: id, type: 'late_check_in' } });
    const late: ApproveVisit = { reason: 'Bus', problems: ['late_check_in'] };
    const checkedOutAt = new Date().toISOString();
    expect(await statusOf(nina.approveVisit(id, { ...late, checkedOutAt }))).toBe(409);
    const checkedInAt = scheduledStart.toISOString();
    const visit = await nina.approveVisit(id, { ...late, checkedInAt });
    expect(visit).toMatchObject({ status: 'in_progress', checkedInAt, checkedOutAt: null });
  });

  it('refuses times that cannot be right, and saves nothing', async () => {
    const { id, checkedInAt, scheduledEnd } = await visitOf('Clara Boyd');
    const start = checkedInAt?.getTime() ?? 0;
    const tries: Partial<ApproveVisit>[] = [
      { checkedOutAt: new Date(start - MINUTE).toISOString() },
      { checkedOutAt: new Date(start).toISOString() },
      { checkedOutAt: new Date(Date.now() + 5 * MINUTE).toISOString() },
      {
        checkedInAt: new Date(start - 48 * 60 * MINUTE).toISOString(),
        checkedOutAt: scheduledEnd.toISOString(),
      },
      { checkedOutAt: scheduledEnd.toISOString(), reason: '   ' },
    ];
    for (const wrong of tries) {
      expect(await statusOf(nina.approveVisit(id, { ...forgotten, ...wrong }))).toBe(400);
    }
    expect((await visitOf('Clara Boyd')).checkedOutAt).toBeNull();
    expect(await db.auditLog.count()).toBe(0);
  });

  it('refuses when something new happened since the office looked', async () => {
    const { id, agencyId } = await visitOf('Arthur Bell');
    await db.visitException.create({ data: { agencyId, visitId: id, type: 'weak_gps' } });
    expect(await statusOf(nina.approveVisit(id, far))).toBe(409);
    const both: ApproveVisit = { ...far, problems: ['weak_gps', 'outside_fence'] };
    expect((await nina.approveVisit(id, both)).status).toBe('done');
    const { exceptions } = await visitOf('Arthur Bell');
    expect(exceptions.every(({ status }) => status === 'resolved')).toBe(true);
  });

  it('saves one approval when two people press at once', async () => {
    const { id } = await visitOf('Arthur Bell');
    const karen = (await api.signIn('karen.wells@example.com')).client;
    const answers = await Promise.all([
      statusOf(nina.approveVisit(id, far)),
      statusOf(karen.approveVisit(id, far)),
    ]);
    expect(answers.sort()).toEqual([200, 409]);
    expect(await db.auditLog.count()).toBe(1);
  });

  it('has nothing to approve on a visit without problems', async () => {
    const { id } = await visitOf('Robert Johnson');
    expect(await statusOf(nina.approveVisit(id, far))).toBe(409);
  });

  it('cannot reach another agency', async () => {
    const other = await db.agency.create({ data: { name: 'Other', timeZone: 'UTC' } });
    const { id } = await visitOf('Arthur Bell');
    const karen = await db.user.findUniqueOrThrow({ where: { email: 'karen.wells@example.com' } });
    const { client } = await api.signIn('karen.wells@example.com');
    await db.user.update({ where: { id: karen.id }, data: { agencyId: other.id } });
    expect((await client.reviewQueue()).visits).toEqual([]);
    expect(await statusOf(client.approveVisit(id, far))).toBe(404);
    expect(await statusOf(client.visitHistory(id))).toBe(404);
  });
});
