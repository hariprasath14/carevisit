import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Fragment } from 'react';
import { useSearchParams } from 'react-router';
import { todayIn, type BoardVisit } from '@carevisit/shared';
import { FilterField, FilterSelect } from '../components/Filters';
import { LoadProblem } from '../components/LoadProblem';
import { PeriodPicker } from '../components/PeriodPicker';
import { StatusBadge } from '../components/StatusBadge';
import { CaregiverName, Cell, ClientName, Head, OpenRow, Table } from '../components/Table';
import { api } from '../lib/api';
import { lookOf, REFRESH_MS, serviceNames, statusNames } from '../lib/board';
import { useOpenVisit } from '../lib/open-visit';
import { readPeriod } from '../lib/period';
import { useNow } from '../lib/use-now';
import {
  actualText,
  byDay,
  dayTitle,
  filterVisits,
  isStatus,
  timesText,
  type VisitDay,
} from '../lib/visit-list';

const statusOptions = [
  { value: '', label: 'Every status' },
  ...Object.entries(statusNames).map(([value, label]) => ({ value, label })),
];

/** Finds any visit: by dates, client, caregiver, street or status. */
export function VisitsPage({ timeZone }: { timeZone: string }) {
  const [params, setParams] = useSearchParams();
  const { open } = useOpenVisit();
  const today = todayIn(timeZone, new Date(useNow()));
  const { period, problem } = readPeriod(params, today);

  const list = useQuery({
    queryKey: ['visits', period],
    queryFn: ({ signal }) => api.visitsBetween(period, signal),
    enabled: !problem,
    refetchInterval: REFRESH_MS,
    placeholderData: keepPreviousData,
  });

  const search = params.get('search') ?? '';
  const status = params.get('status');
  const caregiverId = params.get('caregiver');
  const change = (values: Record<string, string>) => {
    setParams(
      (old) => {
        for (const [key, value] of Object.entries(values)) {
          if (value) old.set(key, value);
          else old.delete(key);
        }
        return old;
      },
      { replace: true },
    );
  };

  const visits = filterVisits(list.data?.visits ?? [], {
    search,
    status: isStatus(status) ? status : null,
    caregiverId,
  });

  return (
    <>
      <title>Visits · CareVisit</title>
      <h1 className="text-3xl font-semibold tracking-tight">Visits</h1>
      <div role="search" className="mt-5 mb-2 flex flex-wrap items-center gap-2.5">
        <FilterField
          type="search"
          label="Search visits"
          placeholder="Client, caregiver or street"
          value={search}
          onChange={({ target }) => {
            change({ search: target.value });
          }}
          className="max-w-[330px] flex-[1_1_220px]"
        />
        <PeriodPicker today={today} />
        <FilterSelect
          label="Status"
          options={statusOptions}
          value={status ?? ''}
          onChange={(value) => {
            change({ status: value });
          }}
        />
        <FilterSelect
          label="Caregiver"
          options={[
            { value: '', label: 'Every caregiver' },
            ...(list.data?.caregivers ?? []).map(({ id, name }) => ({ value: id, label: name })),
          ]}
          value={caregiverId ?? ''}
          onChange={(value) => {
            change({ caregiver: value });
          }}
        />
        {search || status || caregiverId ? (
          <button
            type="button"
            onClick={() => {
              change({ search: '', status: '', caregiver: '' });
            }}
            className="min-h-11 cursor-pointer px-1 font-semibold underline underline-offset-4"
          >
            Clear
          </button>
        ) : null}
      </div>

      {problem ? null : list.data ? (
        <div className={list.isPlaceholderData ? 'opacity-50' : ''}>
          {visits.length > 0 ? (
            <VisitTable
              days={byDay(visits, timeZone, today)}
              today={today}
              timeZone={timeZone}
              onOpen={open}
            />
          ) : (
            <p className="py-8 text-soft">No visits match. Try other dates or clear the filters.</p>
          )}
        </div>
      ) : (
        <div className="py-8 text-soft">
          {list.isError ? (
            <LoadProblem
              error={list.error}
              text="The visits could not be loaded."
              onRetry={() => void list.refetch()}
            />
          ) : (
            <p>Loading the visits</p>
          )}
        </div>
      )}
    </>
  );
}

interface VisitTableProps {
  days: VisitDay[];
  today: string;
  timeZone: string;
  onOpen: (id: string) => void;
}

const VisitTable = ({ days, today, timeZone, onOpen }: VisitTableProps) => (
  <Table>
    <thead>
      <tr>
        <Head>Client</Head>
        <Head>Caregiver</Head>
        <Head>Service</Head>
        <Head>Planned</Head>
        <Head>Actual</Head>
        <Head>Status</Head>
      </tr>
    </thead>
    <tbody>
      {days.map(({ date, visits }, i) => (
        <Fragment key={date}>
          <tr>
            <th
              scope="rowgroup"
              colSpan={6}
              className={`pb-2.5 text-left text-base font-semibold ${i === 0 ? 'pt-3' : 'pt-7'}`}
            >
              {dayTitle(date, today)}
              <span className="ml-2 text-[15px] font-normal text-soft">
                {visits.length} {visits.length === 1 ? 'visit' : 'visits'}
              </span>
            </th>
          </tr>
          {visits.map((visit) => (
            <VisitRow key={visit.id} visit={visit} timeZone={timeZone} onOpen={onOpen} />
          ))}
        </Fragment>
      ))}
    </tbody>
  </Table>
);

interface VisitRowProps {
  visit: BoardVisit;
  timeZone: string;
  onOpen: (id: string) => void;
}

function VisitRow({ visit, timeZone, onOpen }: VisitRowProps) {
  const look = lookOf(visit);
  return (
    <OpenRow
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
      <Cell className={visit.checkedInAt ? '' : 'text-soft'}>{actualText(visit, timeZone)}</Cell>
      <Cell>
        <span className="flex items-center gap-2">
          <StatusBadge status={look} />
          {statusNames[look]}
        </span>
      </Cell>
    </OpenRow>
  );
}
