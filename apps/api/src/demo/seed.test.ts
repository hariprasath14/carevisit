import { careTaskSchema, doorPaletteFor, doorPalettes, noteFieldsSchema } from '@carevisit/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testDatabaseUrl } from '../../test/test-db';
import { verifyPassword } from '../auth/password';
import { checkHealth, createDb } from '../db';
import { measureFence } from '../visits/fence';
import { demoClientId, seedDemo } from './seed';

const db = createDb(testDatabaseUrl());
const now = new Date('2026-12-12T08:10:00Z');
const options = {
  now,
  home: { lat: 13.0418, lng: 80.2341 },
  timeZone: 'Asia/Kolkata',
  password: 'test-password',
};

beforeAll(() => seedDemo(db, options, true), 60_000);
afterAll(() => db.$disconnect());

const visitWith = (status: 'scheduled' | 'in_progress' | 'done') =>
  db.visit.findFirstOrThrow({ where: { status }, orderBy: { id: 'asc' } });

describe('demo data', () => {
  it('has one agency with its people and two days of visits', async () => {
    expect(await db.agency.count()).toBe(1);
    expect(await db.user.count({ where: { role: 'coordinator' } })).toBe(2);
    expect(await db.user.count({ where: { role: 'caregiver' } })).toBe(8);
    expect(await db.client.count()).toBe(20);
    expect(await db.visit.count()).toBe(40);
    expect(await db.visitTask.count()).toBe(160);
  });

  it('shows every status today', async () => {
    const groups = await db.visit.groupBy({ by: ['status'] });
    expect(groups.map((group) => group.status).sort()).toEqual(
      ['done', 'exception', 'in_progress', 'late', 'missed', 'scheduled'].sort(),
    );
  });

  it('can be reset and filled again', async () => {
    await seedDemo(db, options, true);
    expect(await db.visit.count()).toBe(40);
  }, 60_000);

  it('saves tasks and note fields in the agreed shape', async () => {
    const clients = await db.client.findMany();
    for (const client of clients) careTaskSchema.array().min(1).parse(client.careTasks);
    const notes = await db.careNote.findMany();
    expect(notes.length).toBeGreaterThan(0);
    for (const note of notes) noteFieldsSchema.strict().parse(note.fields);
  });

  it("quotes the caregiver's own words for each concern", async () => {
    const concerns = await db.concern.findMany({ include: { note: true } });
    expect(concerns).toHaveLength(2);
    for (const concern of concerns) expect(concern.note.transcript).toContain(concern.quote);
  });

  it('gives accounts a working password', async () => {
    const user = await db.user.findUniqueOrThrow({ where: { email: 'priya.raman@example.com' } });
    expect(await verifyPassword('test-password', user.passwordHash)).toBe(true);
  });

  it('gives each client the door from the mockups', () => {
    expect(doorPaletteFor(demoClientId(0))).toBe(doorPalettes[0]);
    expect(doorPaletteFor(demoClientId(7))).toBe(doorPalettes[7 % doorPalettes.length]);
  });
});

describe('distance check', () => {
  const northOf = (client: { lat: number; lng: number }, metres: number) => ({
    lat: client.lat + metres / 110_640,
    lng: client.lng,
  });

  it('accepts a position inside the fence and refuses one outside', async () => {
    const client = await db.client.findFirstOrThrow();
    const near = await measureFence(db, client.agencyId, client.id, northOf(client, 140));
    const far = await measureFence(db, client.agencyId, client.id, northOf(client, 160));
    expect(near.insideFence).toBe(true);
    expect(near.distanceM).toBeCloseTo(140, -1);
    expect(far.insideFence).toBe(false);
  });

  it('does not find a client through another agency', async () => {
    const client = await db.client.findFirstOrThrow();
    const otherAgency = '99999999-0000-4000-8000-000000000001';
    await expect(measureFence(db, otherAgency, client.id, client)).rejects.toThrow(
      'Client not found',
    );
  });
});

describe('rules the database enforces', () => {
  it('has PostGIS', async () => {
    expect((await checkHealth(db)).postgis).toMatch(/^3\./);
  });

  it('refuses to change or delete the history', async () => {
    const visit = await visitWith('done');
    const row = await db.auditLog.create({
      data: { agencyId: visit.agencyId, entity: 'visit', entityId: visit.id, action: 'test' },
    });
    await expect(
      db.auditLog.update({ where: { id: row.id }, data: { action: 'changed' } }),
    ).rejects.toThrow('cannot be changed or deleted');
    await expect(db.auditLog.delete({ where: { id: row.id } })).rejects.toThrow(
      'cannot be changed or deleted',
    );
  });

  it('refuses a link to another agency', async () => {
    const other = await db.agency.create({ data: { name: 'Other', timeZone: 'UTC' } });
    const visit = await visitWith('scheduled');
    await expect(
      db.visit.create({
        data: {
          agencyId: other.id,
          clientId: visit.clientId,
          caregiverId: visit.caregiverId,
          serviceType: 'personal_care',
          scheduledStart: visit.scheduledStart,
          scheduledEnd: visit.scheduledEnd,
        },
      }),
    ).rejects.toThrow(/foreign key/i);
    await db.agency.delete({ where: { id: other.id } });
  });

  it('refuses a check-out without a check-in', async () => {
    const visit = await visitWith('scheduled');
    await expect(
      db.visit.update({ where: { id: visit.id }, data: { checkedOutAt: now } }),
    ).rejects.toThrow('visits_actual_times');
  });

  it('refuses a second open problem of the same kind', async () => {
    const { agencyId, visitId, type } = await db.visitException.findFirstOrThrow();
    await expect(db.visitException.create({ data: { agencyId, visitId, type } })).rejects.toThrow(
      /unique constraint/i,
    );
  });
});
