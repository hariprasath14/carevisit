import {
  clock24In,
  todayIn,
  type Period,
  type VisitRecord,
  type VisitRecords,
} from '@carevisit/shared';
import type { SignedInUser } from '../auth/users';
import type { Db } from '../db';
import type { VisitEventModel } from '../generated/prisma/models';
import { openProblems, startsBetween, summaryDetails, visitsFor } from '../visits/list';
import { findCorrections } from '../visits/review';
import { toCsv } from './csv';

const toPlace = (event: VisitEventModel | undefined): VisitRecord['checkIn'] =>
  event
    ? {
        lat: event.lat,
        lng: event.lng,
        distanceM: event.distanceM,
        accuracyM: event.accuracyM,
      }
    : null;

/** Finished visits, newest day first. A visit with an open problem is held back. */
export async function listRecords(
  db: Db,
  user: SignedInUser,
  { from, to }: Period,
  now = new Date(),
): Promise<VisitRecords> {
  const { timeZone } = user.agency;
  const visits = await db.visit.findMany({
    where: {
      ...visitsFor(user),
      scheduledStart: await startsBetween(db, { from, to }, timeZone),
      checkedInAt: { not: null },
    },
    orderBy: [{ scheduledStart: 'asc' }, { id: 'asc' }],
    include: { ...summaryDetails, events: true },
  });
  const isHeld = (visit: (typeof visits)[number]) => openProblems(visit, now).length > 0;
  const ready = visits.filter((visit) => !isHeld(visit));
  const corrections = await findCorrections(
    db,
    user,
    ready.map(({ id }) => id),
  );

  const records = ready.flatMap((visit): VisitRecord[] => {
    const { client, caregiver, checkedInAt, checkedOutAt, events } = visit;
    if (!checkedInAt || !checkedOutAt) return [];
    return [
      {
        visitId: visit.id,
        serviceType: visit.serviceType,
        client: { id: client.id, name: client.name, address: client.address },
        caregiver: { id: caregiver.id, name: caregiver.name, photo: caregiver.photo },
        date: todayIn(timeZone, visit.scheduledStart),
        start: checkedInAt.toISOString(),
        end: checkedOutAt.toISOString(),
        plannedStart: visit.scheduledStart.toISOString(),
        plannedEnd: visit.scheduledEnd.toISOString(),
        checkIn: toPlace(events.find(({ type }) => type === 'check_in')),
        checkOut: toPlace(events.find(({ type }) => type === 'check_out')),
        correction: corrections.get(visit.id) ?? null,
      },
    ];
  });
  return {
    from,
    to,
    // The sort keeps the order within a day.
    records: records.sort((a, b) => b.date.localeCompare(a.date)),
    heldBack: visits.filter(isHeld).length,
  };
}

const columns = [
  'visit_id',
  'service_type',
  'client_id',
  'client_name',
  'location_address',
  'caregiver_id',
  'caregiver_name',
  'service_date',
  'start_time',
  'end_time',
  'planned_start',
  'planned_end',
  'time_zone',
  'check_in_lat',
  'check_in_lng',
  'check_in_distance_m',
  'check_in_accuracy_m',
  'check_out_lat',
  'check_out_lng',
  'check_out_distance_m',
  'check_out_accuracy_m',
  'times_corrected',
  'correction_reason',
];

const placeCells = (place: VisitRecord['checkIn']) =>
  place
    ? [place.lat, place.lng, Math.round(place.distanceM), Math.round(place.accuracyM)]
    : [null, null, null, null];

/** One row for each visit, with clock times where the agency is. */
export function recordsCsv({ records }: VisitRecords, timeZone: string): string {
  const local = (time: string) => {
    const date = new Date(time);
    return `${todayIn(timeZone, date)} ${clock24In(timeZone, date)}`;
  };
  return toCsv(
    columns,
    records.map((record) => [
      record.visitId,
      record.serviceType,
      record.client.id,
      record.client.name,
      record.client.address,
      record.caregiver.id,
      record.caregiver.name,
      record.date,
      local(record.start),
      local(record.end),
      local(record.plannedStart),
      local(record.plannedEnd),
      timeZone,
      ...placeCells(record.checkIn),
      ...placeCells(record.checkOut),
      record.correction ? 'yes' : 'no',
      record.correction?.reason ?? null,
    ]),
  );
}

/** The same records for another computer system. These times are exact, in UTC. */
export function recordsJson(
  { from, to, records }: VisitRecords,
  agency: SignedInUser['agency'],
): string {
  const file = {
    agency: agency.name,
    timeZone: agency.timeZone,
    from,
    to,
    records: records.map(({ caregiver: { id, name }, ...record }) => ({
      ...record,
      caregiver: { id, name },
    })),
  };
  return `${JSON.stringify(file, null, 2)}\n`;
}
