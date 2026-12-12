import type { ListedVisit } from '@carevisit/shared';
import { distanceText, lookOf, serviceNames, statusNames, timeIn } from '../lib/board';
import { lateText, leftEarlyText, timesText, troubleText } from '../lib/visit-list';
import { StatusBadge } from './StatusBadge';
import { CaregiverName, Cell, ClientName, Head, OpenRow, Table } from './Table';

interface DayTableProps {
  visits: ListedVisit[];
  timeZone: string;
  now: number;
  onOpen: (id: string) => void;
}

/** The visits of one day, the earliest first, with what was planned and what happened. */
export const DayTable = ({ visits, timeZone, now, onOpen }: DayTableProps) => (
  <Table>
    <thead>
      <tr>
        <Head>Client</Head>
        <Head>Caregiver</Head>
        <Head>Service</Head>
        <Head>Planned</Head>
        <Head>Actual</Head>
        <Head>At check-in</Head>
        <Head>Status</Head>
      </tr>
    </thead>
    <tbody>
      {visits.map((visit) => {
        const look = lookOf(visit);
        return (
          <OpenRow
            key={visit.id}
            onClick={() => {
              onOpen(visit.id);
            }}
          >
            <Cell>
              <ClientName client={visit.client} isOpen={visit.status === 'in_progress'}>
                {visit.client.address}
              </ClientName>
            </Cell>
            <Cell>
              <CaregiverName caregiver={visit.caregiver} />
            </Cell>
            <Cell>{serviceNames[visit.serviceType]}</Cell>
            <Cell>{timesText(timeZone, visit.scheduledStart, visit.scheduledEnd)}</Cell>
            <Cell>
              <Actual visit={visit} timeZone={timeZone} now={now} />
            </Cell>
            <Cell>
              {visit.checkIn ? (
                <span className={visit.checkIn.insideFence ? '' : 'text-alert'}>
                  {distanceText(visit.checkIn.distanceM)} from the door
                </span>
              ) : (
                <span className="text-soft">–</span>
              )}
            </Cell>
            <Cell>
              <span className="flex items-center gap-2">
                <StatusBadge status={look} />
                {statusNames[look]}
              </span>
            </Cell>
          </OpenRow>
        );
      })}
    </tbody>
  </Table>
);

/** When the caregiver was there, and how that differs from the plan. */
function Actual({
  visit,
  timeZone,
  now,
}: Omit<DayTableProps, 'visits' | 'onOpen'> & { visit: ListedVisit }) {
  const { checkedInAt, checkedOutAt, problems, isCorrected } = visit;
  if (!checkedInAt) {
    const trouble = troubleText(visit, now);
    return trouble ? (
      <span className="text-alert">{trouble}</span>
    ) : (
      <span className="text-soft">Not yet</span>
    );
  }
  const different = [lateText(visit), leftEarlyText(visit)].filter((text) => text !== null);
  return (
    <>
      {checkedOutAt ? (
        timesText(timeZone, checkedInAt, checkedOutAt)
      ) : (
        <>
          {timeIn(timeZone, new Date(checkedInAt))} –{' '}
          {problems.includes('missing_check_out') ? (
            <span className="text-alert">no check-out</span>
          ) : (
            'now'
          )}
        </>
      )}
      {different.length > 0 ? (
        <span className="block text-sm text-alert">{different.join(', ')}</span>
      ) : null}
      {isCorrected ? (
        <span className="block text-sm text-soft">Corrected by the office</span>
      ) : null}
    </>
  );
}
