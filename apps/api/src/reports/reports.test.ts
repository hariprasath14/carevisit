import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  addDays,
  ApiError,
  minutesWorked,
  todayIn,
  weekOf,
  type ApiClient,
  type VisitRecords,
} from '@carevisit/shared';
import { startTestApi, testPassword, type TestApi } from '../../test/test-app';
import { testDatabaseUrl } from '../../test/test-db';
import { createDb } from '../db';
import { seedDemo } from '../demo/seed';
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
  const options = { now: new Date(), home, timeZone, password: testPassword, pastDays: 13 };
  await seedDemo(db, options, true);
  nina = (await api.signIn('nina.brooks@example.com')).client;
  priya = (await api.signIn('priya.raman@example.com')).client;
}, 60_000);
afterAll(async () => {
  api.close();
  await db.$disconnect();
});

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
  it('has every visit of those days, and everybody to choose from', async () => {
    const { visits, caregivers } = await nina.visitsBetween(period);
    expect(visits).toHaveLength(await db.visit.count());
    expect(caregivers).toHaveLength(8);
    const day = await nina.visitsBetween({ from: today, to: today });
    expect(day.visits).toEqual((await nina.board({ date: today })).visits);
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
      where: { checkedOutAt: { not: null }, exceptions: { none: { status: 'open' } } },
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
    expect(before.heldBack).toBe(3);
    expect(has(before)).toBe(false);

    const checkedOutAt = clara.scheduledEnd.toISOString();
    const reason = 'Client told us, "she left on time"';
    await nina.approveVisit(clara.id, { reason, problems: ['missing_check_out'], checkedOutAt });
    const after = await nina.records(period);
    expect(after.heldBack).toBe(2);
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
    const file: unknown = JSON.parse(await (await nina.recordsFile(period, 'json')).text());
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

describe('timesheets', () => {
  it('add up to the visit records, day by day', async () => {
    for (const week of [today, addDays(today, -7)]) {
      const { days, caregivers } = await nina.timesheets(week);
      expect(days).toEqual(weekOf(week));
      expect(caregivers).toHaveLength(8);
      const { records } = await nina.records({ from: days[0] ?? '', to: days[6] ?? '' });
      for (const { caregiver, days: worked } of caregivers) {
        for (const [i, { minutes }] of worked.entries()) {
          const own = records.filter(
            (record) => record.caregiver.id === caregiver.id && record.date === days[i],
          );
          const sum = own.reduce(
            (total, { start, end }) => total + minutesWorked(new Date(start), new Date(end)),
            0,
          );
          expect(minutes).toBe(sum);
        }
      }
    }
  });

  it('do not count a visit that waits for review, but say so', async () => {
    const visit = await db.visit.findFirstOrThrow({
      where: { exceptions: { some: { type: 'late_check_in', status: 'open' } } },
    });
    const day = todayIn(timeZone, visit.scheduledStart);
    const { days, caregivers } = await nina.timesheets(day);
    const own = caregivers.find(({ caregiver }) => caregiver.id === visit.caregiverId);
    expect(own?.days[days.indexOf(day)]).toMatchObject({ toReview: 1 });
  });

  it('download as CSV with the hours as a decimal', async () => {
    const week = addDays(today, -7);
    const { days, caregivers } = await nina.timesheets(week);
    const file = await (await nina.timesheetsFile(week)).text();
    const rows = file
      .trim()
      .split('\r\n')
      .slice(1)
      .map((line) => line.split(','));
    const minutes = caregivers.flatMap((one) => one.days.map((day) => day.minutes));
    expect(rows).toHaveLength(minutes.filter((count) => count > 0).length);
    for (const [, , date, , count, hours] of rows) {
      expect(days).toContain(date);
      expect(Number(hours)).toBeCloseTo(Number(count) / 60, 1);
    }
  });
});

describe('who may see reports', () => {
  it('is only the office', async () => {
    expect(await statusOf(priya.visitsBetween(period))).toBe(403);
    expect(await statusOf(priya.records(period))).toBe(403);
    expect(await statusOf(priya.recordsFile(period, 'csv'))).toBe(403);
    expect(await statusOf(priya.timesheets(today))).toBe(403);
    expect(await statusOf(priya.timesheetsFile(today))).toBe(403);
  });

  it('is only their own agency', async () => {
    const other = await otherAgencyVisit();
    const { visits, caregivers } = await nina.visitsBetween(period);
    const { records } = await nina.records(period);
    expect(visits.some(({ id }) => id === other.id)).toBe(false);
    expect(records.some(({ visitId }) => visitId === other.id)).toBe(false);
    expect(caregivers.some(({ id }) => id === other.caregiverId)).toBe(false);
    const sheets = await nina.timesheets(today);
    expect(sheets.caregivers.some(({ caregiver }) => caregiver.id === other.caregiverId)).toBe(
      false,
    );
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
