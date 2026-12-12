import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router';
import {
  addDays,
  hoursText,
  timesheetsFileName,
  weekOf,
  type Timesheets as Sheets,
} from '@carevisit/shared';
import { api } from '../lib/api';
import { useDownload } from '../lib/download';
import { isDay, periodText, writePeriod } from '../lib/period';
import { Avatar } from './Avatar';
import { Button } from './Button';
import { HeldBack } from './HeldBack';
import { Icon } from './Icon';
import { LoadProblem } from './LoadProblem';
import { StatusBadge } from './StatusBadge';
import { Cell, Head, OpenRow, RowButton, Table } from './Table';

const sum = (numbers: number[]) => numbers.reduce((total, one) => total + one, 0);

/** "Mon 7". */
const dayHead = (date: string) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'short', day: 'numeric' }).format(
    new Date(`${date}T00:00:00Z`),
  );

/** The hours each caregiver worked in one week. */
export function Timesheets({ today }: { today: string }) {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const download = useDownload();
  const wanted = params.get('week');
  const [thisMonday = today] = weekOf(today);
  const [monday = today] = weekOf(isDay(wanted) ? wanted : today);
  const period = { from: monday, to: addDays(monday, 6) };

  const list = useQuery({
    queryKey: ['timesheets', monday],
    queryFn: ({ signal }) => api.timesheets(monday, signal),
    placeholderData: keepPreviousData,
  });
  const isCurrent = list.isSuccess && !list.isPlaceholderData;
  const all = list.data?.caregivers.flatMap(({ days }) => days) ?? [];

  const showWeek = (next: string) => {
    setParams((old) => {
      if (next === thisMonday) old.delete('week');
      else old.set('week', next);
      return old;
    });
  };
  /** Opens that caregiver's visits in the same week. */
  const showVisits = (caregiverId: string) => {
    const search = new URLSearchParams({ caregiver: caregiverId });
    if (monday !== thisMonday) writePeriod(search, period);
    void navigate(`/visits?${search.toString()}`);
  };

  return (
    <>
      <div className="mt-5 mb-2.5 flex flex-wrap items-center justify-between gap-x-7 gap-y-3.5">
        <div className="flex flex-wrap items-center gap-x-[18px] gap-y-3">
          <div className="-ml-2 flex items-center gap-1 text-[17px] font-semibold">
            <WeekButton
              label="Week before"
              icon="left"
              onClick={() => {
                showWeek(addDays(monday, -7));
              }}
            />
            <h2>{periodText(period)}</h2>
            <WeekButton
              label="Week after"
              icon="right"
              disabled={monday >= thisMonday}
              onClick={() => {
                showWeek(addDays(monday, 7));
              }}
            />
          </div>
          {isCurrent ? (
            <HeldBack
              count={sum(all.map(({ toReview }) => toReview))}
              text="not counted until reviewed."
            />
          ) : null}
        </div>
        <Button
          busy={download.isPending}
          disabled={!isCurrent || all.every(({ minutes }) => minutes === 0)}
          onClick={() => {
            download.mutate({
              name: timesheetsFileName(monday),
              load: () => api.timesheetsFile(monday),
            });
          }}
        >
          Download
        </Button>
      </div>
      {list.data ? (
        <div className={list.isPlaceholderData ? 'opacity-50' : ''}>
          <HoursTable sheets={list.data} onOpen={showVisits} />
        </div>
      ) : (
        <div className="py-8 text-soft">
          {list.isError ? (
            <LoadProblem
              error={list.error}
              text="The timesheets could not be loaded."
              onRetry={() => void list.refetch()}
            />
          ) : (
            <p>Loading the timesheets</p>
          )}
        </div>
      )}
    </>
  );
}

const Hours = ({ minutes }: { minutes: number }) =>
  minutes > 0 ? (
    hoursText(minutes)
  ) : (
    <span className="text-soft">
      <span aria-hidden="true">–</span>
      <span className="sr-only">No hours</span>
    </span>
  );

interface HoursTableProps {
  sheets: Sheets;
  onOpen: (caregiverId: string) => void;
}

const HoursTable = ({ sheets: { days, caregivers }, onOpen }: HoursTableProps) => (
  <Table>
    <thead>
      <tr>
        <Head>Caregiver</Head>
        {days.map((date) => (
          <Head key={date} className="text-right">
            {dayHead(date)}
          </Head>
        ))}
        <Head className="text-right">Total</Head>
      </tr>
    </thead>
    <tbody>
      {caregivers.map(({ caregiver, days: worked }) => (
        <OpenRow
          key={caregiver.id}
          onClick={() => {
            onOpen(caregiver.id);
          }}
        >
          <Cell>
            <RowButton className="min-h-[38px] font-semibold">
              <Avatar person={caregiver} />
              {caregiver.name}
            </RowButton>
          </Cell>
          {worked.map(({ minutes, toReview }, i) => (
            <Cell key={days[i]}>
              <span className="flex items-center justify-end gap-1.5">
                {toReview > 0 ? (
                  <span title="Not all counted yet: a visit needs a review">
                    <StatusBadge status="exception" />
                    <span className="sr-only">A visit needs a review.</span>
                  </span>
                ) : null}
                <Hours minutes={minutes} />
              </span>
            </Cell>
          ))}
          <Cell className="text-right font-semibold">
            <Hours minutes={sum(worked.map(({ minutes }) => minutes))} />
          </Cell>
        </OpenRow>
      ))}
    </tbody>
    <tfoot className="font-semibold">
      <tr>
        <Cell>Everyone</Cell>
        {days.map((date, i) => (
          <Cell key={date} className="text-right">
            <Hours minutes={sum(caregivers.map((one) => one.days[i]?.minutes ?? 0))} />
          </Cell>
        ))}
        <Cell className="text-right">
          <Hours
            minutes={sum(caregivers.flatMap((one) => one.days.map(({ minutes }) => minutes)))}
          />
        </Cell>
      </tr>
    </tfoot>
  </Table>
);

interface WeekButtonProps {
  label: string;
  icon: 'left' | 'right';
  disabled?: boolean;
  onClick: () => void;
}

const WeekButton = ({ label, icon, disabled = false, onClick }: WeekButtonProps) => (
  <button
    type="button"
    aria-label={label}
    disabled={disabled}
    onClick={onClick}
    className="grid size-9 cursor-pointer place-items-center rounded-full hover:bg-fill disabled:cursor-default disabled:bg-transparent disabled:opacity-25"
  >
    <Icon name={icon} size={20} />
  </button>
);
