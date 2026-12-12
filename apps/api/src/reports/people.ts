import {
  addDays,
  todayIn,
  weekOf,
  type CaregiverStory,
  type ClientStory,
  type ReportFilter,
  type VisitStatus,
} from '@carevisit/shared';
import type { SignedInUser } from '../auth/users';
import type { Db } from '../db';
import { HttpError } from '../http-error';
import { toOfficeNote, visitDetails } from '../visits/detail';
import { summaryDetails, toSummary, visitsFor } from '../visits/list';
import { findReportVisits, toCaregiver, toClient, type ReportVisit } from './visits';

const LATEST_NOTES = 3;

/** For a day with more than one visit: what the office should know first. */
const mostImportant: VisitStatus[] = [
  'exception',
  'missed',
  'late',
  'in_progress',
  'scheduled',
  'done',
];

interface Person {
  clientId?: string;
  caregiverId?: string;
}

/** What a client's and a caregiver's panel have in common. */
async function findStory(db: Db, user: SignedInUser, person: Person, week: string, now: Date) {
  const days = weekOf(week);
  const today = todayIn(user.agency.timeZone, now);
  const find = (period: Pick<ReportFilter, 'from' | 'to'>) =>
    findReportVisits(db, user, { ...period, ...person }, now);
  const [ofWeek, ofMonth, next] = await Promise.all([
    find({ from: days[0] ?? week, to: days.at(-1) ?? week }),
    find({ from: addDays(today, -27), to: today }),
    db.visit.findFirst({
      where: { ...visitsFor(user), ...person, checkedInAt: null, scheduledStart: { gt: now } },
      orderBy: [{ scheduledStart: 'asc' }, { id: 'asc' }],
      include: summaryDetails,
    }),
  ]);

  const statusOf = ({ row, problems }: ReportVisit) =>
    problems.length > 0 ? 'exception' : toSummary(row, now).status;
  const settled = ofWeek.filter(({ minutes }) => minutes !== null);
  const started = ofMonth.filter(({ outcome }) => outcome !== null);
  const happened = started.filter(({ outcome }) => outcome !== 'missed');
  const story: Omit<ClientStory, 'client' | 'caregivers' | 'notes'> = {
    days: days.map((date) => {
      const found = new Set(ofWeek.filter((visit) => visit.date === date).map(statusOf));
      return { date, status: mostImportant.find((status) => found.has(status)) ?? null };
    }),
    plannedMinutes: settled.reduce((sum, visit) => sum + visit.plannedMinutes, 0),
    minutes: settled.reduce((sum, visit) => sum + (visit.minutes ?? 0), 0),
    last4Weeks: {
      planned: started.length,
      happened: happened.length,
      onTime: happened.filter(({ issues }) => !issues.includes('late_check_in')).length,
    },
    next: next && toSummary(next, now),
  };
  return { story, happened };
}

/** How often each person comes up, the most often first. */
function countPeople<T extends { id: string; name: string }>(people: T[]) {
  return [...Map.groupBy(people, ({ id }) => id).values()]
    .flatMap((same) => (same[0] ? [{ person: same[0], visits: same.length }] : []))
    .sort((a, b) => b.visits - a.visits || a.person.name.localeCompare(b.person.name));
}

export async function getClientStory(
  db: Db,
  user: SignedInUser,
  id: string,
  week: string,
  now = new Date(),
): Promise<ClientStory> {
  const client = await db.client.findFirst({
    where: { agencyId: user.agencyId, id },
    select: { id: true, name: true, address: true, photo: true, goodToKnow: true },
  });
  if (!client) throw new HttpError(404, 'This client was not found');
  const [{ story, happened }, withNotes] = await Promise.all([
    findStory(db, user, { clientId: id }, week, now),
    db.visit.findMany({
      where: { ...visitsFor(user), clientId: id, notes: { some: { status: 'confirmed' } } },
      orderBy: [{ scheduledStart: 'desc' }, { id: 'desc' }],
      take: LATEST_NOTES,
      include: visitDetails,
    }),
  ]);
  return {
    ...story,
    client,
    caregivers: countPeople(happened.map(({ row }) => toCaregiver(row))).map(
      ({ person, visits }) => ({ caregiver: person, visits }),
    ),
    notes: withNotes.flatMap(({ id: visitId, scheduledStart, notes }) => {
      const note = toOfficeNote(notes[0]);
      if (note?.status !== 'confirmed') return [];
      return [{ visitId, date: todayIn(user.agency.timeZone, scheduledStart), note }];
    }),
  };
}

export async function getCaregiverStory(
  db: Db,
  user: SignedInUser,
  id: string,
  week: string,
  now = new Date(),
): Promise<CaregiverStory> {
  const caregiver = await db.caregiver.findFirst({
    where: { agencyId: user.agencyId, id },
    select: { id: true, name: true, phone: true, photo: true },
  });
  if (!caregiver) throw new HttpError(404, 'This caregiver was not found');
  const { story, happened } = await findStory(db, user, { caregiverId: id }, week, now);
  return {
    ...story,
    caregiver,
    clients: countPeople(happened.map(({ row }) => toClient(row))).map(({ person, visits }) => ({
      client: person,
      visits,
    })),
  };
}
