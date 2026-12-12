import { useQuery } from '@tanstack/react-query';
import { lazy, Suspense, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router';
import { addDays, clockIn, todayIn, type Board, type BoardVisit } from '@carevisit/shared';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { LoadProblem } from '../components/LoadProblem';
import { Segments } from '../components/Segments';
import { StatusBadge } from '../components/StatusBadge';
import { Timeline } from '../components/Timeline';
import { api } from '../lib/api';
import {
  countLooks,
  dayName,
  firstName,
  headlineFor,
  newsBetween,
  REFRESH_MS,
  statusNames,
  type When,
} from '../lib/board';
import { say } from '../lib/message';
import { useOpenVisit } from '../lib/open-visit';
import { useNow } from '../lib/use-now';

// The map library is only loaded when someone opens the map.
const BoardMap = lazy(() => import('../components/BoardMap'));

const views = { timeline: 'Timeline', map: 'Map' };

const isDay = (value: string | null): value is string =>
  value !== null && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));

/** The office's board for one day. It asks the server for news every few seconds. */
export function TodayPage({ timeZone }: { timeZone: string }) {
  const now = useNow();
  const [params, setParams] = useSearchParams();
  const { visitId, open } = useOpenVisit();
  const today = todayIn(timeZone, new Date(now));
  const wanted = params.get('date');
  const date = isDay(wanted) ? wanted : today;
  const when: When = date < today ? 'past' : date > today ? 'future' : 'today';
  const view = params.get('view') === 'map' ? 'map' : 'timeline';

  const board = useQuery({
    queryKey: ['board', date],
    queryFn: ({ signal }) => api.board({ date, signal }),
    refetchInterval: REFRESH_MS,
  });
  useNews(board.data);

  const showDay = (next: string) => {
    setParams((old) => {
      old.delete('visit');
      if (next === today) old.delete('date');
      else old.set('date', next);
      return old;
    });
  };
  const showView = (next: string) => {
    setParams(
      (old) => {
        if (next === 'map') old.set('view', next);
        else old.delete('view');
        return old;
      },
      { replace: true },
    );
  };

  const visits = board.data?.visits ?? [];
  const headline = board.data ? headlineFor(visits, when, timeZone) : null;

  return (
    <>
      <title>Today · CareVisit</title>
      <header className="flex flex-wrap items-start justify-between gap-x-7 gap-y-4">
        <div>
          <div className="mb-2.5 -ml-2.5 flex items-center gap-0.5 font-medium">
            <DayButton
              label="Day before"
              icon="left"
              onClick={() => {
                showDay(addDays(date, -1));
              }}
            />
            <span>{dayName(date)}</span>
            <DayButton
              label="Day after"
              icon="right"
              onClick={() => {
                showDay(addDays(date, 1));
              }}
            />
            {when === 'today' ? null : (
              <button
                type="button"
                onClick={() => {
                  showDay(today);
                }}
                className="ml-2 min-h-[34px] cursor-pointer underline underline-offset-4"
              >
                Back to today
              </button>
            )}
          </div>
          <h1 className="text-3xl font-semibold tracking-tight">{headline?.title ?? 'Today'}</h1>
          {headline?.text ? <p className="mt-1.5 text-soft">{headline.text}</p> : null}
        </div>
        <div className="flex flex-wrap gap-3">
          {headline?.call ? <CallButton caregiver={headline.call} /> : null}
          <Segments label="How to show the day" options={views} value={view} onChange={showView} />
        </div>
      </header>

      {board.data ? (
        <>
          <Counts visits={visits} />
          {board.isError ? (
            <p role="alert" className="mb-4 rounded-2xl bg-review-fill px-[18px] py-3 text-review">
              The latest news can’t be loaded. This is how it was at{' '}
              {clockIn(timeZone, new Date(board.dataUpdatedAt))}.
            </p>
          ) : null}
          {visits.length === 0 ? null : view === 'map' ? (
            <Suspense fallback={<p className="text-soft">Loading the map</p>}>
              <BoardMap key={date} visits={visits} openId={visitId} onOpen={open} />
            </Suspense>
          ) : (
            <Timeline
              key={date}
              visits={visits}
              timeZone={timeZone}
              when={when}
              now={now}
              openId={visitId}
              onOpen={open}
            />
          )}
        </>
      ) : (
        <div className="mt-2 text-soft">
          {board.isError ? (
            <LoadProblem
              error={board.error}
              text="The visits could not be loaded."
              onRetry={() => void board.refetch()}
            />
          ) : (
            <p>Loading the visits</p>
          )}
        </div>
      )}
    </>
  );
}

/** Says it when someone checks in or out while the page is open. */
function useNews(board: Board | undefined): void {
  const before = useRef(board);
  useEffect(() => {
    const old = before.current;
    before.current = board;
    if (!old || !board || old.date !== board.date) return;
    const news = newsBetween(old.visits, board.visits);
    if (news) say(news.text, news.visitId);
  }, [board]);
}

interface DayButtonProps {
  label: string;
  icon: 'left' | 'right';
  onClick: () => void;
}

const DayButton = ({ label, icon, onClick }: DayButtonProps) => (
  <button
    type="button"
    aria-label={label}
    onClick={onClick}
    className="grid size-[34px] cursor-pointer place-items-center rounded-full hover:bg-fill"
  >
    <Icon name={icon} size={20} />
  </button>
);

/** The office calls from its own phone, so this shows the number. */
const CallButton = ({ caregiver }: { caregiver: { name: string; phone: string } }) => (
  <Button
    onClick={() => {
      say(`${caregiver.name}: ${caregiver.phone}`);
    }}
  >
    Call {firstName(caregiver.name)}
  </Button>
);

/** Also explains the badges on the cards. */
const Counts = ({ visits }: { visits: BoardVisit[] }) => (
  <ul aria-label="Visits by status" className="mt-5 mb-4 flex flex-wrap gap-x-[22px] gap-y-1">
    {countLooks(visits).map(({ status, count }) => (
      <li key={status} className="flex min-h-8 items-center gap-2">
        <StatusBadge status={status} />
        <span>
          <b className="font-semibold">{count}</b> {statusNames[status].toLowerCase()}
        </span>
      </li>
    ))}
  </ul>
);
