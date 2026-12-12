import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  addDays,
  ApiError,
  minutesWorked,
  sumHours,
  todayIn,
  weekOf,
  type ApiClient,
  type VisitRecord,
  type VisitRecords,
} from '@carevisit/shared';
import { startTestApi, testPassword, type TestApi } from '../../test/test-app';
import { testDatabaseUrl } from '../../test/test-db';
import { createDb } from '../db';
import { seedDemo } from '../demo/seed';
import { startsBetween } from '../visits/list';
import { toCsv } from './csv';
import { recordsCsv } from './records';

const db = createDb(testDatabaseUrl());
const timeZone = 'Asia/Kolkata';
const home = { lat: 13.0418, lng: 80.2341 };
const MINUTE = 60_000;
let api: TestApi;
let nina: ApiClient;
let priya: ApiClient;

/** Wide enough for all the demo visits, whatever the time is now. */
const today = todayIn(timeZone, new Date());
const period = { from: addDays(today, -14), to: addDays(today, 2) };

beforeAll(async () => {
  api = await startTestApi(db);
  const options = { now: new Date(), home, timeZone, password: testPassword, pastDays: 27 };
  await seedDemo(db, options, true);
  nina = (await api.signIn('nina.brooks@example.com')).client;
  priya = (await api.signIn('priya.raman@example.com')).client;
}, 60_000);
afterAll(async () => {
  api.close();
  await db.$disconnect();
});

/** When the visits of `period` start. */
const days = () => startsBetween(db, period, timeZone);

const statusOf = (request: Promise<unknown>) =>
  request.then(
    () => 200,
    (error: unknown) => (error instanceof ApiError ? error.status : error),
  );

/** Another agency with one finished visit yesterday. */
async function otherAgencyVisit() {
  const agency = await db.agency.create({ data: { name: 'Other Agency', timeZone: 'UTC' } });
  const client = await db.client.create({
    data: {
      agencyId: agency.id,
      name: 'Somebody Else',
      address: '1 Far Street',
      ...home,
      careTasks: [],
    },
  });
  const caregiver = await db.caregiver.create({
    data: { agencyId: agency.id, name: 'Other Person', phone: '1', preferredLanguage: 'en-US' },
  });
  const start = new Date(Date.now() - 26 * 60 * MINUTE);
  const end = new Date(start.getTime() + 60 * MINUTE);
  return db.visit.create({
    data: {
      agencyId: agency.id,
      clientId: client.id,
      caregiverId: caregiver.id,
      serviceType: 'personal_care',
      scheduledStart: start,
      scheduledEnd: end,
      checkedInAt: start,
      checkedOutAt: end,
      status: 'done',
    },
  });
}

describe('visits between two days', () => {
  it('has every visit of those days, the same as the board', async () => {
    const { visits } = await nina.visitsBetween(period);
    expect(visits).toHaveLength(await db.visit.count({ where: { scheduledStart: await days() } }));
    const day = await nina.visitsBetween({ from: today, to: today });
    const board = await nina.board({ date: today });
    expect(day.visits).toMatchObject(board.visits);
    expect(day.visits).toHaveLength(board.visits.length);
  });

  it('says what went wrong, also when it is settled', async () => {
    const { visits } = await nina.visitsBetween(period);
    for (const visit of visits) {
      const late = visit.checkedInAt
        ? (Date.parse(visit.checkedInAt) - Date.parse(visit.scheduledStart)) / MINUTE
        : 0;
      expect(visit.issues.includes('late_check_in')).toBe(late > 10);
      expect(visit.issues.includes('missed')).toBe(visit.status === 'missed');
      expect(visit.issues).toEqual(expect.arrayContaining(visit.problems));
      expect(visit.checkIn === null).toBe(visit.checkedInAt === null);
      expect(visit.issues.includes('outside_fence')).toBe(visit.awayM !== null);
    }
    const settled = visits.filter(({ status, issues }) => status === 'done' && issues.length > 0);
    expect(settled.length).toBeGreaterThan(5);
    // The office filled in these times. Other approvals changed no time.
    const corrected = visits.filter(({ isCorrected }) => isCorrected);
    expect(corrected.length).toBeGreaterThan(0);
    for (const { issues } of corrected) expect(issues).toEqual(['missing_check_out']);
  });

  it('come with everybody to choose from', async () => {
    const { clients, caregivers } = await nina.people();
    expect(clients).toHaveLength(20);
    expect(caregivers).toHaveLength(8);
  });

  it('refuses days in the wrong order, and more than a month', async () => {
    const wrong = { from: today, to: addDays(today, -1) };
    const long = { from: addDays(today, -31), to: today };
    expect(await statusOf(nina.visitsBetween(wrong))).toBe(400);
    expect(await statusOf(nina.visitsBetween(long))).toBe(400);
    expect(await statusOf(nina.records(long))).toBe(400);
    expect(await statusOf(nina.visitsBetween({ ...long, from: addDays(today, -30) }))).toBe(200);
  });
});

describe('visit records', () => {
  it('match the saved visits, with all six facts', async () => {
    const { records } = await nina.records(period);
    const done = await db.visit.findMany({
      where: {
        scheduledStart: await days(),
        checkedOutAt: { not: null },
        exceptions: { none: { status: 'open' } },
      },
      include: { client: true, caregiver: true, events: true },
    });
    expect(records).toHaveLength(done.length);
    expect(done.length).toBeGreaterThan(100);
    for (const visit of done) {
      const record = records.find(({ visitId }) => visitId === visit.id);
      const arrived = visit.events.find(({ type }) => type === 'check_in');
      expect(record).toMatchObject({
        serviceType: visit.serviceType,
        client: { name: visit.client.name, address: visit.client.address },
        caregiver: { name: visit.caregiver.name },
        date: todayIn(timeZone, visit.scheduledStart),
        start: visit.checkedInAt?.toISOString(),
        end: visit.checkedOutAt?.toISOString(),
        checkIn: { lat: arrived?.lat, lng: arrived?.lng, distanceM: arrived?.distanceM },
      });
    }
    const dates = records.map(({ date }) => date);
    expect(dates).toEqual([...dates].sort().reverse());
  });

  it('hold back a visit until it is reviewed, then show the correction', async () => {
    const clara = await db.visit.findFirstOrThrow({
      where: { client: { name: 'Clara Boyd' }, checkedInAt: { not: null }, checkedOutAt: null },
    });
    const has = ({ records }: VisitRecords) => records.some(({ visitId }) => visitId === clara.id);
    const before = await nina.records(period);
    expect(before.held).toHaveLength(3);
    expect(has(before)).toBe(false);
    expect(before.held.find(({ visitId }) => visitId === clara.id)).toMatchObject({
      end: null,
      problems: ['missing_check_out'],
    });

    const checkedOutAt = clara.scheduledEnd.toISOString();
    const reason = 'Client told us, "she left on time"';
    await nina.approveVisit(clara.id, { reason, problems: ['missing_check_out'], checkedOutAt });
    const after = await nina.records(period);
    expect(after.held).toHaveLength(2);
    expect(after.records.find(({ visitId }) => visitId === clara.id)).toMatchObject({
      end: checkedOutAt,
      checkOut: null,
      correction: { by: 'Nina Brooks', reason },
    });
    const file = await (await nina.recordsFile(period, 'csv')).text();
    expect(file).toContain('yes,"Client told us, ""she left on time"""');
  });

  it('do not call a visit corrected when only its place was approved', async () => {
    const arthur = await db.visit.findFirstOrThrow({
      where: { exceptions: { some: { type: 'outside_fence', status: 'open' } } },
    });
    await nina.approveVisit(arthur.id, { reason: 'Planned', problems: ['outside_fence'] });
    const { records } = await nina.records(period);
    expect(records.find(({ visitId }) => visitId === arthur.id)).toMatchObject({
      correction: null,
    });
  });

  it('download as CSV with clock times where the agency is', async () => {
    const list = await nina.records(period);
    const file = await (await nina.recordsFile(period, 'csv')).text();
    expect(file).toBe(recordsCsv(list, timeZone).replace('\uFEFF', ''));
    const [first] = list.records;
    if (!first) throw new Error('There are no records');
    const lines = recordsCsv({ ...list, records: [first] }, timeZone).split('\r\n');
    const columns = lines[0]?.replace('\uFEFF', '').split(',') ?? [];
    const cells = lines[1]?.split(',') ?? [];
    expect(cells).toHaveLength(columns.length);
    const row = Object.fromEntries(columns.map((column, i) => [column, cells[i]]));
    expect(row).toMatchObject({
      service_type: first.serviceType,
      client_name: first.client.name,
      location_address: first.client.address,
      caregiver_name: first.caregiver.name,
      service_date: first.date,
      time_zone: timeZone,
    });
    // India is 5:30 ahead of UTC all year.
    const inIndia = new Date(Date.parse(first.start) + 330 * MINUTE).toISOString();
    expect(row.start_time).toBe(inIndia.slice(0, 16).replace('T', ' '));
  });

  it('download as JSON with the same records', async () => {
    const list = await nina.records(period);
    const text = await (await nina.recordsFile(period, 'json')).text();
    expect(text).not.toContain('photo');
    const file: unknown = JSON.parse(text);
    expect(file).toMatchObject({
      agency: 'Sunrise Home Care',
      timeZone,
      ...period,
      records: list.records.map(({ visitId, start, end }) => ({ visitId, start, end })),
    });
  });

  it('come as a file with a name', async () => {
    const { token } = await api.signIn('nina.brooks@example.com');
    const res = await fetch(
      `${api.baseUrl}/exports/evv?from=${period.from}&to=${period.to}&format=csv`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    expect(res.headers.get('content-type')).toContain('text/csv');
    expect(res.headers.get('content-disposition')).toContain(
      `visit-records-${period.from}-to-${period.to}.csv`,
    );
    expect(new Uint8Array(await res.arrayBuffer()).slice(0, 3)).toEqual(
      new Uint8Array([0xef, 0xbb, 0xbf]),
    );
  });
});

describe('filters', () => {
  it('narrow every report and file to one client or one caregiver', async () => {
    const all = await nina.records(period);
    const [first] = all.records;
    if (!first) throw new Error('There are no records');
    for (const [filter, isOwn] of [
      [{ clientId: first.client.id }, (one: VisitRecord) => one.client.id === first.client.id],
      [
        { caregiverId: first.caregiver.id },
        (one: VisitRecord) => one.caregiver.id === first.caregiver.id,
      ],
    ] as const) {
      const own = all.records.filter(isOwn);
      expect(own.length).toBeLessThan(all.records.length);
      expect((await nina.records({ ...period, ...filter })).records).toEqual(own);
      const file: unknown = JSON.parse(
        await (await nina.recordsFile({ ...period, ...filter }, 'json')).text(),
      );
      expect(file).toMatchObject({ records: own.map(({ visitId }) => ({ visitId })) });
      const hours = await nina.hours({ ...period, ...filter });
      const worked = hours.caregivers.flatMap(({ visits }) => visits);
      expect(worked.filter(({ minutes, start }) => minutes !== null && start)).toHaveLength(
        own.length,
      );
    }
  });
});

describe('hours', () => {
  it('add up to the visit records', async () => {
    const { records, held } = await nina.records(period);
    const { caregivers } = await nina.hours(period);
    for (const { caregiver, visits } of caregivers) {
      const own = records.filter((record) => record.caregiver.id === caregiver.id);
      const { worked, toReview } = sumHours(visits);
      expect(worked).toBe(
        own.reduce((sum, { start, end }) => sum + minutesWorked(new Date(start), new Date(end)), 0),
      );
      const waiting = held.filter((record) => record.caregiver.id === caregiver.id);
      expect(toReview).toBe(waiting.length);
    }
  });

  it('count a missed visit as planned, but not worked', async () => {
    const visit = await db.visit.findFirstOrThrow({
      where: { checkedInAt: null, scheduledEnd: { lt: new Date() } },
    });
    const day = todayIn(timeZone, visit.scheduledStart);
    const { caregivers } = await nina.hours({ from: day, to: day });
    const found = caregivers
      .flatMap(({ visits }) => visits)
      .find((one) => one.visitId === visit.id);
    expect(found).toMatchObject({ date: day, start: null, minutes: 0 });
    expect(found?.plannedMinutes).toBeGreaterThan(0);
  });

  it('download as CSV with the hours as a decimal', async () => {
    const week = { from: addDays(today, -7), to: addDays(today, -1) };
    const { caregivers } = await nina.hours(week);
    const file = await (await nina.hoursFile(week)).text();
    const rows = file
      .trim()
      .split('\r\n')
      .slice(1)
      .map((line) => line.split(','));
    for (const { caregiver, visits } of caregivers) {
      const own = rows.filter(([id]) => id === caregiver.id);
      expect(own).toHaveLength(new Set(visits.map(({ date }) => date)).size);
      expect(own.reduce((sum, row) => sum + Number(row[5]), 0)).toBe(sumHours(visits).worked);
    }
    for (const [, , , , , minutes, hours] of rows) {
      expect(Number(hours)).toBeCloseTo(Number(minutes) / 60, 1);
    }
  });
});

describe('the overview', () => {
  const week = { from: addDays(today, -6), to: today };

  it('agrees with the visits behind it', async () => {
    const [overview, { visits }] = await Promise.all([
      nina.overview(week),
      nina.visitsBetween(week),
    ]);
    const started = visits.filter(({ status }) => status !== 'scheduled' && status !== 'late');
    const missed = visits.filter(({ status }) => status === 'missed').length;
    expect(overview.totals).toEqual({
      planned: started.length,
      happened: started.length - missed,
      toReview: visits.filter(({ problems }) => problems.length > 0).length,
    });
    expect(overview.bars.map(({ date }) => date)).toEqual(
      Array.from({ length: 7 }, (_, i) => addDays(week.from, i)),
    );
    const sum = overview.bars.reduce((total, bar) => total + bar.onTime + bar.late + bar.missed, 0);
    expect(sum).toBe(started.length);
    for (const { type, count, toReview } of overview.issues) {
      expect(count).toBe(visits.filter(({ issues }) => issues.includes(type)).length);
      expect(toReview).toBe(
        visits.filter(({ problems }) => problems.some((problem) => problem === type)).length,
      );
    }
  });

  it('compares with the same weekdays before', async () => {
    const { before } = await nina.overview(week);
    const earlier = await nina.overview({ from: addDays(today, -13), to: addDays(today, -7) });
    expect(before).toEqual({
      planned: earlier.totals.planned,
      happened: earlier.totals.happened,
    });
    const day = await nina.overview({ from: today, to: today });
    const dayBefore = await nina.overview({ from: addDays(today, -7), to: addDays(today, -7) });
    expect(day.before.planned).toBe(dayBefore.totals.planned);
  });

  it('shows one day hour by hour', async () => {
    const day = addDays(today, -1);
    const { bars, totals } = await nina.overview({ from: day, to: day });
    expect(bars.every(({ hour }) => hour !== null)).toBe(true);
    const sum = bars.reduce((total, bar) => total + bar.onTime + bar.late + bar.missed, 0);
    expect(sum).toBe(totals.planned);
  });

  it('names who got less care and who started late', async () => {
    const { shortOfCare, lateCaregivers, lateStarts } = await nina.overview(period);
    expect(shortOfCare.length).toBeGreaterThan(0);
    for (const { missed, shortOn, minutes, plannedMinutes } of shortOfCare) {
      expect(missed > 0 || shortOn !== null).toBe(true);
      expect(minutes).toBeLessThan(plannedMinutes);
    }
    expect(lateCaregivers.length).toBeGreaterThan(1);
    for (const { onTime, visits } of lateCaregivers) expect(onTime).toBeLessThan(visits);
    for (const { minutesLate } of lateStarts) expect(minutesLate).toBeGreaterThanOrEqual(10);
  });

  it('is empty for days without visits', async () => {
    const day = addDays(today, 20);
    const overview = await nina.overview({ from: day, to: day });
    expect(overview).toMatchObject({ totals: { planned: 0 }, bars: [], shortOfCare: [] });
  });
});

describe('one client or caregiver', () => {
  it('has the week, the last four weeks and who comes', async () => {
    const { clients, caregivers } = await nina.people();
    const clara = clients.find(({ name }) => name === 'Clara Boyd');
    if (!clara) throw new Error('Clara is missing');
    const story = await nina.client(clara.id, today);
    expect(story.days.map(({ date }) => date)).toEqual(weekOf(today));
    expect(story.last4Weeks.planned).toBeGreaterThan(5);
    const count = story.caregivers.reduce((sum, { visits }) => sum + visits, 0);
    expect(count).toBe(story.last4Weeks.happened);
    expect(Date.parse(story.next?.scheduledStart ?? '')).toBeGreaterThan(Date.now());

    const person = story.caregivers[0]?.caregiver;
    expect(caregivers).toContainEqual(person);
    const own = await nina.caregiver(person?.id ?? '', today);
    expect(own.caregiver).toMatchObject({ name: person?.name });
    expect(own.clients.some(({ client }) => client.id === clara.id)).toBe(true);
    expect(own.last4Weeks.onTime).toBeLessThanOrEqual(own.last4Weeks.happened);
  });

  it('shows saved notes only, never a draft', async () => {
    const { clients } = await nina.people();
    const drafts = await db.careNote.findMany({ where: { status: 'draft' } });
    let saved = 0;
    for (const { id } of clients) {
      const { notes } = await nina.client(id, today);
      saved += notes.length;
      const shown = notes.map(({ note }) => note.id);
      expect(drafts.some((draft) => shown.includes(draft.id))).toBe(false);
    }
    expect(saved).toBeGreaterThan(0);
  });
});

describe('who may see reports', () => {
  it('is only the office', async () => {
    const { clients, caregivers } = await nina.people();
    const [client, caregiver] = [clients[0]?.id ?? '', caregivers[0]?.id ?? ''];
    for (const request of [
      () => priya.people(),
      () => priya.visitsBetween(period),
      () => priya.overview(period),
      () => priya.hours(period),
      () => priya.hoursFile(period),
      () => priya.records(period),
      () => priya.recordsFile(period, 'csv'),
      () => priya.client(client, today),
      () => priya.caregiver(caregiver, today),
    ]) {
      expect(await statusOf(request())).toBe(403);
    }
  });

  it('is only their own agency', async () => {
    const other = await otherAgencyVisit();
    const { clientId, caregiverId } = other;
    const { visits } = await nina.visitsBetween(period);
    expect(visits.some(({ id }) => id === other.id)).toBe(false);
    const people = await nina.people();
    expect(people.clients.some(({ id }) => id === clientId)).toBe(false);
    expect(people.caregivers.some(({ id }) => id === caregiverId)).toBe(false);
    for (const filter of [{ clientId }, { caregiverId }]) {
      expect((await nina.records({ ...period, ...filter })).records).toEqual([]);
      expect((await nina.hours({ ...period, ...filter })).caregivers).toEqual([]);
      expect((await nina.overview({ ...period, ...filter })).totals.planned).toBe(0);
    }
    expect(await statusOf(nina.client(clientId, today))).toBe(404);
    expect(await statusOf(nina.caregiver(caregiverId, today))).toBe(404);
  });
});

describe('a CSV file', () => {
  it('keeps commas, quotes and lines, and turns formulas into text', () => {
    const file = toCsv(
      ['a', 'b'],
      [
        ['one, "two"\nthree', '=1+1'],
        [-3.5, null],
      ],
    );
    expect(file).toBe('\uFEFFa,b\r\n"one, ""two""\nthree",\'=1+1\r\n-3.5,\r\n');
  });
});
