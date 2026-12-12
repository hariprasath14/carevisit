import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import {
  recordsFileName,
  type FileFormat,
  type HeldVisit,
  type ReportFilter,
  type VisitRecord,
} from '@carevisit/shared';
import { api } from '../lib/api';
import { countText, dayShort, distanceText, serviceNames, timeIn } from '../lib/board';
import { useDownload } from '../lib/download';
import { useOpenVisit } from '../lib/open-visit';
import { Button } from './Button';
import { Loaded, Nothing, PageContent } from './Page';
import { Segments } from './Segments';
import { StatusBadge } from './StatusBadge';
import { CaregiverName, Cell, ClientName, Head, OpenRow, Table } from './Table';

const formats: Record<FileFormat, string> = { csv: 'CSV', json: 'JSON' };

/** The visit records: which are ready to send, and which are held back. */
export function RecordsReport({ filter, timeZone }: { filter: ReportFilter; timeZone: string }) {
  const { open } = useOpenVisit();
  const [format, setFormat] = useState<FileFormat>('csv');
  const download = useDownload();
  const query = useQuery({
    queryKey: ['records', filter],
    queryFn: ({ signal }) => api.records(filter, signal),
    placeholderData: keepPreviousData,
  });
  return (
    <Loaded query={query} what="records">
      {({ from, to, records, held }, isOld) => {
        const all = records.length + held.length;
        if (all === 0) {
          return (
            <Nothing>
              No finished visits in these days. Try other days or clear the filters.
            </Nothing>
          );
        }
        return (
          <>
            <div className="mt-[18px] mb-2.5 flex flex-wrap items-center justify-between gap-x-7 gap-y-3">
              <div className="max-w-[560px] flex-[1_1_320px]">
                <p className="text-xl font-semibold tracking-tight">
                  {records.length} of {countText(all, 'record')}{' '}
                  {records.length === 1 ? 'is' : 'are'} ready to send
                </p>
                <div aria-hidden="true" className="mt-3 mb-2.5 flex h-3.5 gap-0.5">
                  {records.length > 0 ? (
                    <span className="rounded-[3px] bg-[#85879c]" style={{ flex: records.length }} />
                  ) : null}
                  {held.length > 0 ? (
                    <span className="rounded-[3px] bg-[#b97400]" style={{ flex: held.length }} />
                  ) : null}
                </div>
                <p className="text-soft">
                  Each record needs six facts: service, client, caregiver, date, place, and start
                  and end time.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <Segments
                  label="Kind of file"
                  options={formats}
                  value={format}
                  onChange={setFormat}
                />
                <Button
                  busy={download.isPending}
                  disabled={isOld || records.length === 0}
                  onClick={() => {
                    download.mutate({
                      name: recordsFileName(filter, format),
                      load: () => api.recordsFile(filter, format),
                    });
                  }}
                >
                  Download {countText(records.length, 'record')}
                </Button>
              </div>
            </div>
            <PageContent key={`${from} ${to}`} isOld={isOld}>
              <Table>
                <thead>
                  <tr>
                    <Head>Client</Head>
                    <Head>Service</Head>
                    <Head>Caregiver</Head>
                    <Head>Date</Head>
                    <Head>Place</Head>
                    <Head>Start</Head>
                    <Head>End</Head>
                    <Head>Record</Head>
                  </tr>
                </thead>
                <Group title="Held back until you review them" count={held.length}>
                  {held.map((visit) => (
                    <Row key={visit.visitId} visit={visit} timeZone={timeZone} onOpen={open} />
                  ))}
                </Group>
                <Group title="Ready" count={records.length}>
                  {records.map((visit) => (
                    <Row key={visit.visitId} visit={visit} timeZone={timeZone} onOpen={open} />
                  ))}
                </Group>
              </Table>
            </PageContent>
          </>
        );
      }}
    </Loaded>
  );
}

const Group = ({
  title,
  count,
  children,
}: {
  title: string;
  count: number;
  children: ReactNode;
}) =>
  count > 0 ? (
    <tbody className="group">
      <tr>
        <th
          scope="rowgroup"
          colSpan={8}
          className="pt-7 pb-2.5 text-left text-base font-semibold group-first-of-type:pt-3"
        >
          {title}
          <span className="ml-2 text-[15px] font-normal text-soft">
            {countText(count, 'visit')}
          </span>
        </th>
      </tr>
      {children}
    </tbody>
  ) : null;

const Note = ({ isAlert = false, children }: { isAlert?: boolean; children: ReactNode }) => (
  <span className={`block text-sm ${isAlert ? 'text-alert' : 'text-soft'}`}>{children}</span>
);

interface RowProps {
  visit: VisitRecord | HeldVisit;
  timeZone: string;
  onOpen: (id: string) => void;
}

/** One visit with its six facts. What holds it back stands out. */
function Row({ visit, timeZone, onOpen }: RowProps) {
  const held = 'problems' in visit ? visit : null;
  const problems = held?.problems ?? [];
  const time = (value: string) => timeIn(timeZone, new Date(value));
  const minutesLate = Math.floor(
    (Date.parse(visit.start) - Date.parse(visit.plannedStart)) / 60_000,
  );
  return (
    <OpenRow
      onClick={() => {
        onOpen(visit.visitId);
      }}
    >
      <Cell>
        <ClientName client={visit.client} />
      </Cell>
      <Cell>{serviceNames[visit.serviceType]}</Cell>
      <Cell>
        <CaregiverName caregiver={visit.caregiver} />
      </Cell>
      <Cell>{dayShort(visit.date)}</Cell>
      <Cell>
        {visit.client.address}
        {problems.includes('outside_fence') && held?.awayM ? (
          <Note isAlert>{distanceText(held.awayM)} from the door</Note>
        ) : visit.checkIn ? (
          <Note>{distanceText(visit.checkIn.distanceM)} from the door</Note>
        ) : null}
        {problems.includes('weak_gps') ? <Note isAlert>Weak GPS</Note> : null}
      </Cell>
      <Cell>
        {time(visit.start)}
        {problems.includes('late_check_in') ? <Note isAlert>{minutesLate} min late</Note> : null}
      </Cell>
      <Cell>
        {visit.end ? (
          time(visit.end)
        ) : problems.includes('missing_check_out') ? (
          <b className="font-semibold text-alert">Missing</b>
        ) : (
          <span className="text-soft">Not yet</span>
        )}
        {'correction' in visit && visit.correction ? <Note>Corrected by the office</Note> : null}
      </Cell>
      <Cell>
        {held ? (
          <Link
            to={`/review?item=${visit.visitId}`}
            onClick={(event) => {
              event.stopPropagation();
            }}
            className="inline-flex min-h-8 items-center font-semibold underline underline-offset-4"
          >
            Review
          </Link>
        ) : (
          <span className="flex items-center gap-2">
            <StatusBadge status="done" />
            Ready
          </span>
        )}
      </Cell>
    </OpenRow>
  );
}
