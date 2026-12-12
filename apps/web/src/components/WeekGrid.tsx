import {
  addDays,
  type ListedVisit,
  type Period,
  type VisitIssue,
  type VisitStatus,
} from '@carevisit/shared';
import { countText, dayColumn, firstName, lookOf, statusNames, timeIn } from '../lib/board';
import type { Person } from '../lib/open-person';
import { issueText, timesText, troubleText, weekGrid, type RowKind } from '../lib/visit-list';
import { Avatar } from './Avatar';
import { ClientDoor } from './ClientDoor';
import { StatusBadge } from './StatusBadge';
import { Cell, ClientPicture, Head, RowButton, Table } from './Table';

const fills: Record<VisitStatus, string> = {
  done: 'hover:bg-fill',
  in_progress: 'bg-brand-fill',
  exception: 'bg-review-fill',
  late: 'bg-alert-fill',
  missed: 'bg-alert-fill',
  scheduled: 'text-soft hover:bg-fill',
};

interface WeekGridProps {
  visits: ListedVisit[];
  rows: RowKind;
  /** The problem the page is looking for, if any. */
  issue: VisitIssue | null;
  period: Period;
  today: string;
  timeZone: string;
  now: number;
  onOpenDay: (date: string) => void;
  onOpenPerson: (person: Person) => void;
  onOpenVisit: (id: string) => void;
}

/** A week at a glance: a row for each client or caregiver, and a column for each day. */
export function WeekGrid(props: WeekGridProps) {
  const { visits, rows, issue, period, today, timeZone, now } = props;
  const dates = Array.from({ length: 7 }, (_, i) => addDays(period.from, i));
  return (
    <Table className="min-w-[1040px] table-fixed">
      <thead>
        <tr>
          <Head className="w-[186px] text-left">{rows === 'client' ? 'Client' : 'Caregiver'}</Head>
          {dates.map((date) => (
            <Head key={date} className={`pr-1! text-left ${date === today ? 'text-ink' : ''}`}>
              <button
                type="button"
                title="Open this day"
                onClick={() => {
                  props.onOpenDay(date);
                }}
                className={`min-h-7 cursor-pointer rounded-md px-1 hover:text-ink hover:underline hover:underline-offset-4 ${
                  date === today ? 'font-semibold' : ''
                }`}
              >
                {dayColumn(date)}
                {date === today ? ', today' : ''}
              </button>
            </Head>
          ))}
        </tr>
      </thead>
      <tbody>
        {weekGrid(visits, rows, period, timeZone).map(({ person, days }) => (
          <tr key={person.id}>
            <Cell className="py-2! align-top">
              <RowButton
                className="min-h-11 w-full hover:underline hover:underline-offset-4"
                onClick={() => {
                  props.onOpenPerson({ kind: rows, id: person.id });
                }}
              >
                {'photo' in person ? <Avatar person={person} /> : <ClientPicture id={person.id} />}
                <span className="min-w-0">
                  <b className="block truncate font-semibold">{person.name}</b>
                  <span className="block truncate text-[13px] text-soft">
                    {'address' in person ? person.address : countText(days.flat().length, 'visit')}
                  </span>
                </span>
              </RowButton>
            </Cell>
            {days.map((own, i) => (
              <Cell key={dates[i]} className="py-2! pr-1! align-top">
                {own.map((visit) => (
                  <VisitButton
                    key={visit.id}
                    visit={visit}
                    rows={rows}
                    issue={issue}
                    timeZone={timeZone}
                    now={now}
                    onOpen={props.onOpenVisit}
                  />
                ))}
              </Cell>
            ))}
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

interface VisitButtonProps {
  visit: ListedVisit;
  rows: RowKind;
  issue: VisitIssue | null;
  timeZone: string;
  now: number;
  onOpen: (id: string) => void;
}

/** One visit: who else is there, when, and what needs attention. */
function VisitButton({ visit, rows, issue, timeZone, now, onOpen }: VisitButtonProps) {
  const look = lookOf(visit);
  const other = rows === 'client' ? visit.caregiver : visit.client;
  const trouble = troubleText(visit, now) ?? issueText(visit, issue);
  return (
    <button
      type="button"
      title={`${statusNames[look]}: ${other.name}, ${timesText(timeZone, visit.scheduledStart, visit.scheduledEnd)}`}
      onClick={() => {
        onOpen(visit.id);
      }}
      className={`flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-xl p-1 text-left text-sm leading-tight not-first:mt-0.5 ${fills[look]}`}
    >
      {rows === 'client' ? (
        <span className="relative block flex-none">
          <Avatar person={visit.caregiver} className="size-[27px] text-[10.5px]!" />
          {look === 'scheduled' ? null : (
            <StatusBadge
              status={look}
              className="absolute -right-[5px] -bottom-[5px] size-[13px]! ring-2 ring-white"
            />
          )}
        </span>
      ) : (
        <ClientDoor visit={visit} className="h-8 w-[25px] rounded-md" />
      )}
      <span className="min-w-0">
        {timeIn(timeZone, new Date(visit.scheduledStart))}
        <span
          className={`block truncate text-[13px] tracking-[-.01em] ${trouble ? 'text-[#4c4c58]' : 'text-soft'}`}
        >
          {trouble ?? firstName(other.name)}
        </span>
      </span>
      <span className="sr-only">{statusNames[look]}</span>
    </button>
  );
}
