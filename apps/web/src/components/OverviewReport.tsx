import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { hoursText, type Overview, type ReportFilter } from '@carevisit/shared';
import { keepChoices, useAddress } from '../lib/address';
import { api } from '../lib/api';
import { firstName } from '../lib/board';
import { useOpenPerson } from '../lib/open-person';
import { useOpenVisit } from '../lib/open-visit';
import type { Days, Length } from '../lib/period';
import {
  barNames,
  beforeName,
  beforeText,
  issuesOf,
  overviewTitle,
  reviewText,
  shortReason,
} from '../lib/report';
import { issueNames, timesText } from '../lib/visit-list';
import { Avatar } from './Avatar';
import { ListButton } from './ListButton';
import { Loaded, Nothing, PageContent } from './Page';
import { StatusBadge } from './StatusBadge';
import { ClientPicture } from './Table';

interface OverviewReportProps {
  filter: ReportFilter;
  days: Days;
  today: string;
  timeZone: string;
}

const lengthOf = ({ from, to }: Overview): Length => (from === to ? 'day' : 'week');

/** How the days went, and what needs attention. */
export function OverviewReport({ filter, days, today, timeZone }: OverviewReportProps) {
  const query = useQuery({
    queryKey: ['overview', filter],
    queryFn: ({ signal }) => api.overview(filter, signal),
    placeholderData: keepPreviousData,
  });
  return (
    <Loaded query={query} what="overview">
      {(overview, isOld) => (
        <PageContent
          key={`${overview.from} ${overview.to}`}
          isOld={isOld}
          className="mt-3 pt-2 pb-10!"
        >
          {overview.totals.planned > 0 ? (
            <Contents overview={overview} days={days} today={today} timeZone={timeZone} />
          ) : (
            <Nothing>No visits so far in these days. Try other days or clear the filters.</Nothing>
          )}
        </PageContent>
      )}
    </Loaded>
  );
}

type ContentsProps = Omit<OverviewReportProps, 'filter'> & { overview: Overview };

function Contents({ overview, days, today, timeZone }: ContentsProps) {
  const { params } = useAddress();
  const { totals, before } = overview;
  // The old days stay on screen for a moment, so these come from what is shown.
  const length = lengthOf(overview);
  const isNow = overview.to >= today;
  return (
    <>
      <p className="max-w-[34em] text-2xl leading-[1.3] font-semibold tracking-tight">
        {overviewTitle(overview, { length, isNow })}
      </p>
      <p className="mt-1 text-soft">
        {beforeText(overview, length)}{' '}
        {totals.toReview > 0 ? (
          <>
            {reviewText(totals.toReview)}{' '}
            <Link
              to={keepChoices('/reports', params, { report: 'records' })}
              className="font-semibold text-ink underline underline-offset-4"
            >
              See which
            </Link>
          </>
        ) : null}
      </p>

      <div className="grid gap-x-14 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <Section title={length === 'day' ? 'Visits through the day' : 'Visits each day'}>
          <Bars overview={overview} today={today} onOpenDay={days.openDay} />
        </Section>
        <Section title="What went wrong">
          <Issues
            overview={overview}
            before={before.planned > 0 ? beforeName(overview, length) : null}
          />
        </Section>
      </div>
      <div className="grid gap-x-14 xl:grid-cols-2">
        <Section title="Clients who got less care than planned">
          <ShortOfCare overview={overview} />
        </Section>
        {length === 'day' ? (
          <Section title="Who started late">
            <LateStarts overview={overview} timeZone={timeZone} />
          </Section>
        ) : (
          <Section title="Caregivers who start late most often">
            <LateCaregivers overview={overview} />
          </Section>
        )}
      </div>
    </>
  );
}

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section>
    <h2 className="mt-7 mb-1.5 text-[17px] font-semibold tracking-tight">{title}</h2>
    {children}
  </section>
);

/** From the top of a bar to the bottom. */
const parts = [
  { key: 'missed', name: 'Missed', colour: 'bg-alert' },
  { key: 'late', name: 'Started late', colour: 'bg-[#b97400]' },
  { key: 'onTime', name: 'On time', colour: 'bg-[#85879c]' },
] as const;

const BAR_HEIGHT = 168;
/** With more bars than this, only some get a word under them. */
const MOST_LABELS = 9;

interface BarsProps {
  overview: Overview;
  today: string;
  onOpenDay: (date: string) => void;
}

/** How many visits there were, and how they went. A click opens the day or its visits. */
function Bars({ overview: { bars }, today, onOpenDay }: BarsProps) {
  const { params } = useAddress();
  const navigate = useNavigate();
  const totalOf = ({ onTime, late, missed }: Overview['bars'][number]) => onTime + late + missed;
  const most = Math.max(1, ...bars.map(totalOf));
  const labelEvery = Math.ceil(bars.length / MOST_LABELS);
  return (
    <>
      <div className="flex flex-wrap gap-x-[18px] gap-y-1 text-sm text-soft">
        {parts.toReversed().map(({ key, name, colour }) => (
          <span key={key} className="flex items-center gap-[7px]">
            <span className={`size-[11px] rounded-[3px] ${colour}`} />
            {name}
          </span>
        ))}
      </div>
      <div className="mt-3.5 flex">
        {bars.map((bar, i) => {
          const { short, long } = barNames(bar);
          const total = totalOf(bar);
          const isToday = bar.hour === null && bar.date === today;
          const words = `${long}: ${bar.onTime} on time, ${bar.late} late, ${bar.missed} missed`;
          return (
            <button
              key={bar.hour ?? bar.date}
              type="button"
              title={words}
              aria-label={words}
              onClick={() => {
                if (bar.hour === null) onOpenDay(bar.date);
                else void navigate(keepChoices('/visits', params));
              }}
              className="min-w-0 flex-1 cursor-pointer rounded-t-[10px] hover:bg-[#fafafb]"
            >
              <span className="flex h-[226px] flex-col items-center justify-end border-b border-line">
                {total > 0 ? <b className="mb-1 font-semibold tabular-nums">{total}</b> : null}
                <span className="flex w-[min(38px,58%)] flex-col gap-0.5 overflow-hidden rounded-t">
                  {parts.map(({ key, colour }) =>
                    bar[key] > 0 ? (
                      <span
                        key={key}
                        className={colour}
                        style={{ height: (bar[key] / most) * BAR_HEIGHT }}
                      />
                    ) : null,
                  )}
                </span>
              </span>
              <span
                className={`flex h-7 justify-center pt-[7px] text-sm whitespace-nowrap ${isToday ? 'font-semibold' : 'text-soft'}`}
              >
                {isToday ? 'Today' : i % labelEvery === 0 ? short : null}
              </span>
            </button>
          );
        })}
      </div>
    </>
  );
}

/** Each kind of problem with its count. A click shows those visits. */
function Issues({ overview, before }: { overview: Overview; before: string | null }) {
  const { params } = useAddress();
  const navigate = useNavigate();
  return issuesOf(overview).map((issue) => (
    <ListButton
      key={issue.type}
      picture={
        <b className="min-w-[34px] text-[22px] font-semibold tracking-tight tabular-nums">
          {issue.count}
        </b>
      }
      end={
        issue.toReview > 0 ? (
          <span className="flex items-center gap-2">
            <StatusBadge status="exception" />
            {issue.toReview} to review
          </span>
        ) : null
      }
      onClick={() => {
        const choice: Record<string, string> =
          issue.type === 'missed' ? { status: 'missed' } : { issue: issue.type };
        void navigate(keepChoices('/visits', params, choice));
      }}
    >
      {issueNames[issue.type]}
      {before ? (
        <span className="block text-sm text-soft">
          {issue.before} the {before}
        </span>
      ) : null}
    </ListButton>
  ));
}

function ShortOfCare({ overview }: { overview: Overview }) {
  const { open } = useOpenPerson();
  if (overview.shortOfCare.length === 0) {
    return <p className="text-soft">Everyone got the care that was planned.</p>;
  }
  return overview.shortOfCare.map((one) => (
    <ListButton
      key={one.client.id}
      picture={<ClientPicture id={one.client.id} />}
      end={
        <>
          {hoursText(one.minutes)} of {hoursText(one.plannedMinutes)}
          <span className="block text-sm text-alert">
            {hoursText(one.plannedMinutes - one.minutes)} less
          </span>
        </>
      }
      onClick={() => {
        open({ kind: 'client', id: one.client.id });
      }}
    >
      <b className="block truncate font-semibold">{one.client.name}</b>
      <span className="block text-sm text-soft">{shortReason(one, lengthOf(overview))}</span>
    </ListButton>
  ));
}

const nobodyLate = <p className="text-soft">Nobody started more than 10 minutes late.</p>;

function LateCaregivers({ overview: { lateCaregivers } }: { overview: Overview }) {
  const { open } = useOpenPerson();
  if (lateCaregivers.length === 0) return nobodyLate;
  return lateCaregivers.map(({ caregiver, onTime, visits }) => (
    <ListButton
      key={caregiver.id}
      picture={<Avatar person={caregiver} />}
      end={`${onTime} of ${visits} on time`}
      onClick={() => {
        open({ kind: 'caregiver', id: caregiver.id });
      }}
    >
      <b className="block truncate font-semibold">{caregiver.name}</b>
      <span className="mt-[7px] block h-2 max-w-[320px] overflow-hidden rounded bg-hair">
        <span
          className="block h-full rounded bg-[#85879c]"
          style={{ width: `${(onTime / visits) * 100}%` }}
        />
      </span>
    </ListButton>
  ));
}

function LateStarts({ overview, timeZone }: { overview: Overview; timeZone: string }) {
  const { open } = useOpenVisit();
  if (overview.lateStarts.length === 0) return nobodyLate;
  return overview.lateStarts.map(
    ({ visitId, caregiver, client, plannedStart, plannedEnd, minutesLate }) => (
      <ListButton
        key={visitId}
        picture={<Avatar person={caregiver} />}
        end={<span className="text-alert">{minutesLate} min late</span>}
        onClick={() => {
          open(visitId);
        }}
      >
        <b className="block truncate font-semibold">{caregiver.name}</b>
        <span className="block truncate text-sm text-soft">
          At {firstName(client.name)}’s, {timesText(timeZone, plannedStart, plannedEnd)}
        </span>
      </ListButton>
    ),
  );
}
