import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { recordsFileName, type FileFormat, type VisitRecord } from '@carevisit/shared';
import { api } from '../lib/api';
import { dayShort, distanceText, serviceNames, timeIn } from '../lib/board';
import { useDownload } from '../lib/download';
import { useOpenVisit } from '../lib/open-visit';
import { readPeriod } from '../lib/period';
import { Button } from './Button';
import { HeldBack } from './HeldBack';
import { LoadProblem } from './LoadProblem';
import { PeriodPicker } from './PeriodPicker';
import { Segments } from './Segments';
import { CaregiverName, Cell, ClientName, Head, OpenRow, Table } from './Table';

const formats: Record<FileFormat, string> = { csv: 'CSV', json: 'JSON' };

/** Finished visits with the six facts each record needs. The download holds the same visits. */
export function VisitRecords({ today, timeZone }: { today: string; timeZone: string }) {
  const [params] = useSearchParams();
  const { open } = useOpenVisit();
  const [format, setFormat] = useState<FileFormat>('csv');
  const { period, problem } = readPeriod(params, today);
  const download = useDownload();
  const list = useQuery({
    queryKey: ['records', period],
    queryFn: ({ signal }) => api.records(period, signal),
    enabled: !problem,
    placeholderData: keepPreviousData,
  });
  const records = list.data?.records ?? [];
  /** False while another period is loading, when the old list still shows. */
  const isCurrent = !problem && list.isSuccess && !list.isPlaceholderData;

  return (
    <>
      <div className="mt-5 mb-2.5 flex flex-wrap items-center justify-between gap-x-7 gap-y-3.5">
        <div className="flex flex-wrap items-center gap-x-[18px] gap-y-3">
          <PeriodPicker today={today} />
          {isCurrent ? (
            <p>
              <b className="font-semibold">
                {records.length} {records.length === 1 ? 'record' : 'records'} ready.
              </b>{' '}
              <HeldBack count={list.data.heldBack} text="held back until reviewed." />
            </p>
          ) : null}
        </div>
        <div className="flex items-center gap-3">
          <Segments label="Kind of file" options={formats} value={format} onChange={setFormat} />
          <Button
            busy={download.isPending}
            disabled={!isCurrent || records.length === 0}
            onClick={() => {
              download.mutate({
                name: recordsFileName(period, format),
                load: () => api.recordsFile(period, format),
              });
            }}
          >
            Download
          </Button>
        </div>
      </div>
      {problem ? null : list.data ? (
        <div className={list.isPlaceholderData ? 'opacity-50' : ''}>
          {records.length > 0 ? (
            <RecordTable records={records} timeZone={timeZone} onOpen={open} />
          ) : (
            <p className="py-8 text-soft">No finished visits in these dates.</p>
          )}
        </div>
      ) : (
        <div className="py-8 text-soft">
          {list.isError ? (
            <LoadProblem
              error={list.error}
              text="The records could not be loaded."
              onRetry={() => void list.refetch()}
            />
          ) : (
            <p>Loading the records</p>
          )}
        </div>
      )}
    </>
  );
}

interface RecordTableProps {
  records: VisitRecord[];
  timeZone: string;
  onOpen: (id: string) => void;
}

const RecordTable = ({ records, timeZone, onOpen }: RecordTableProps) => (
  <Table>
    <thead>
      <tr>
        <Head>Client</Head>
        <Head>Service</Head>
        <Head>Caregiver</Head>
        <Head>Date</Head>
        <Head>Location</Head>
        <Head>Start</Head>
        <Head>End</Head>
      </tr>
    </thead>
    <tbody>
      {records.map((record) => (
        <OpenRow
          key={record.visitId}
          onClick={() => {
            onOpen(record.visitId);
          }}
        >
          <Cell>
            <ClientName client={record.client} />
          </Cell>
          <Cell>{serviceNames[record.serviceType]}</Cell>
          <Cell>
            <CaregiverName caregiver={record.caregiver} />
          </Cell>
          <Cell>{dayShort(record.date)}</Cell>
          <Cell>
            {record.client.address}
            {record.checkIn ? (
              <span className="block text-sm text-soft">
                Checked in {distanceText(record.checkIn.distanceM)} from the door
              </span>
            ) : null}
          </Cell>
          <Cell>{timeIn(timeZone, new Date(record.start))}</Cell>
          <Cell>
            {timeIn(timeZone, new Date(record.end))}
            {record.correction ? (
              <span className="block text-sm text-soft">Corrected by the office</span>
            ) : null}
          </Cell>
        </OpenRow>
      ))}
    </tbody>
  </Table>
);
