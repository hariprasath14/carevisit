import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { todayIn } from '@carevisit/shared';
import { DaysPicker } from '../components/DaysPicker';
import { DayTable } from '../components/DayTable';
import { PeopleFilters, usePeople } from '../components/Filters';
import { Icon } from '../components/Icon';
import { Loaded, Nothing, Page, PageContent, PageHeader, PageTitle } from '../components/Page';
import { Segments } from '../components/Segments';
import { StatusBadge } from '../components/StatusBadge';
import { WeekGrid } from '../components/WeekGrid';
import { useAddress } from '../lib/address';
import { api } from '../lib/api';
import { countLooks, REFRESH_MS, statusNames } from '../lib/board';
import { useOpenPerson } from '../lib/open-person';
import { useOpenVisit } from '../lib/open-visit';
import { useDays } from '../lib/period';
import { useNow } from '../lib/use-now';
import { filterVisits, isIssue, isStatus, issueNames, type RowKind } from '../lib/visit-list';

const rowKinds: Record<RowKind, string> = { client: 'Clients', caregiver: 'Caregivers' };

/** Every visit of a week as a grid, or of one day as a list. */
export function VisitsPage({ timeZone }: { timeZone: string }) {
  const { params, change } = useAddress();
  const { open: openVisit } = useOpenVisit();
  const { open: openPerson } = useOpenPerson();
  const people = usePeople();
  const now = useNow();
  const today = todayIn(timeZone, new Date(now));
  const days = useDays(today);
  const { period } = days;

  const list = useQuery({
    queryKey: ['visits', period],
    queryFn: ({ signal }) => api.visitsBetween(period, signal),
    refetchInterval: REFRESH_MS,
    placeholderData: keepPreviousData,
  });

  const [wantedStatus, wantedIssue] = [params.get('status'), params.get('issue')];
  const status = isStatus(wantedStatus) ? wantedStatus : null;
  const issue = isIssue(wantedIssue) ? wantedIssue : null;
  const rows = params.get('rows') === 'caregiver' ? 'caregiver' : 'client';

  const visits = filterVisits(list.data?.visits ?? [], people);
  const shown = filterVisits(visits, { status, issue });
  const counts = countLooks(visits);
  // A chosen status stays, also in days that have none.
  if (status && !counts.some((count) => count.status === status)) counts.push({ status, count: 0 });

  return (
    <Page title="Visits">
      <PageHeader>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <PageTitle>Visits</PageTitle>
          <DaysPicker days={days} today={today} />
        </div>
        <PeopleFilters />
      </PageHeader>

      <div className="mt-4 mb-2 flex flex-wrap items-start justify-between gap-x-7 gap-y-2 lg:flex-nowrap">
        <div role="group" aria-label="Show" className="-mx-3 flex flex-wrap gap-1">
          <CountButton
            count={visits.length}
            isOn={!status && !issue}
            onClick={() => {
              change({ status: '', issue: '' });
            }}
          >
            All visits
          </CountButton>
          {counts.map(({ status: one, count }) => (
            <CountButton
              key={one}
              count={count}
              isOn={status === one}
              onClick={() => {
                change({ status: status === one ? '' : one, issue: '' });
              }}
              picture={<StatusBadge status={one} />}
            >
              {statusNames[one]}
            </CountButton>
          ))}
          {issue ? (
            <CountButton
              count={filterVisits(visits, { issue }).length}
              isOn
              onClick={() => {
                change({ issue: '' });
              }}
            >
              {issueNames[issue]}
              <span className="sr-only">, show all again</span>
              <Icon name="close" size={16} />
            </CountButton>
          ) : null}
        </div>
        {days.length === 'week' ? (
          <Segments
            label="Rows"
            options={rowKinds}
            value={rows}
            onChange={(next) => {
              change({ rows: next === 'client' ? '' : next });
            }}
          />
        ) : null}
      </div>

      <Loaded query={list} what="visits">
        {({ from, to }, isOld) => (
          <PageContent key={`${from} ${to}`} isOld={isOld}>
            {shown.length === 0 ? (
              <Nothing>
                {visits.length === 0
                  ? 'No visits in these days. Try other days or clear the filters.'
                  : 'No visits match.'}
              </Nothing>
            ) : from === to ? (
              <DayTable visits={shown} timeZone={timeZone} now={now} onOpen={openVisit} />
            ) : (
              <WeekGrid
                visits={shown}
                rows={rows}
                issue={issue}
                period={{ from, to }}
                today={today}
                timeZone={timeZone}
                now={now}
                onOpenDay={days.openDay}
                onOpenPerson={openPerson}
                onOpenVisit={openVisit}
              />
            )}
          </PageContent>
        )}
      </Loaded>
    </Page>
  );
}

interface CountButtonProps {
  count: number;
  isOn: boolean;
  onClick: () => void;
  picture?: ReactNode;
  children: ReactNode;
}

/** How many visits there are of one kind. A click shows only those. */
const CountButton = ({ count, isOn, onClick, picture, children }: CountButtonProps) => (
  <button
    type="button"
    aria-pressed={isOn}
    onClick={onClick}
    className="flex min-h-10 cursor-pointer items-center gap-2 rounded-xl px-3 font-medium whitespace-nowrap text-soft hover:bg-[#fafafb] aria-pressed:bg-fill aria-pressed:text-ink"
  >
    {picture}
    <b className="text-ink tabular-nums">{count}</b>
    {children}
  </button>
);
