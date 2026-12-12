import {
  clock24In,
  todayIn,
  type HeldVisit,
  type ReportFilter,
  type VisitRecord,
  type VisitRecords,
} from '@carevisit/shared';
import type { SignedInUser } from '../auth/users';
import type { Db } from '../db';
import type { VisitEventModel } from '../generated/prisma/models';
import { findCorrections } from '../visits/review';
import { toCsv } from './csv';
import { findReportVisits, toCaregiver, toClient, type ReportVisit } from './visits';

const toPlace = (event: VisitEventModel | undefined): VisitRecord['checkIn'] =>
  event
    ? {
        lat: event.lat,
        lng: event.lng,
        distanceM: event.distanceM,
        accuracyM: event.accuracyM,
      }
    : null;

/** The sort keeps the order within a day. */
const newestDayFirst = <T extends { date: string }>(list: T[]): T[] =>
  list.sort((a, b) => b.date.localeCompare(a.date));

/** Finished visits, newest day first. A visit with an open problem is held back. */
export async function listRecords(
  db: Db,
  user: SignedInUser,
  filter: ReportFilter,
  now = new Date(),
): Promise<VisitRecords> {
  const visits = await findReportVisits(db, user, filter, now);
  const ready = visits.filter(({ outcome }) => outcome === 'finished');
  const corrections = await findCorrections(
    db,
    user,
    ready.map(({ row }) => row.id),
  );
  const factsOf = ({ row, date }: ReportVisit, checkedInAt: Date) => ({
    visitId: row.id,
    serviceType: row.serviceType,
    client: toClient(row),
    caregiver: toCaregiver(row),
    date,
    start: checkedInAt.toISOString(),
    plannedStart: row.scheduledStart.toISOString(),
    checkIn: toPlace(row.events.find(({ type }) => type === 'check_in')),
  });

  return {
    from: filter.from,
    to: filter.to,
    records: newestDayFirst(
      ready.flatMap((visit): VisitRecord[] => {
        const { checkedInAt, checkedOutAt, scheduledEnd, events, id } = visit.row;
        if (!checkedInAt || !checkedOutAt) return [];
        return [
          {
            ...factsOf(visit, checkedInAt),
            end: checkedOutAt.toISOString(),
            plannedEnd: scheduledEnd.toISOString(),
            checkOut: toPlace(events.find(({ type }) => type === 'check_out')),
            correction: corrections.get(id) ?? null,
          },
        ];
      }),
    ),
    held: newestDayFirst(
      visits.flatMap((visit): HeldVisit[] => {
        const { checkedInAt, checkedOutAt } = visit.row;
        if (visit.outcome !== 'to_review' || !checkedInAt) return [];
        return [
          {
            ...factsOf(visit, checkedInAt),
            end: checkedOutAt?.toISOString() ?? null,
            problems: visit.problems,
            awayM: visit.awayM,
          },
        ];
      }),
    ),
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
    // Pictures are only for our own apps.
    records: records.map(({ client, caregiver, ...record }) => ({
      ...record,
      client: { id: client.id, name: client.name, address: client.address },
      caregiver: { id: caregiver.id, name: caregiver.name },
    })),
  };
  return `${JSON.stringify(file, null, 2)}\n`;
}
