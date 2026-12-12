import { useCallback, useState } from 'react';
import { clockIn, type BoardVisit, type VisitStatus } from '@carevisit/shared';
import {
  byCaregiver,
  doingNow,
  firstName,
  lookOf,
  shortStatus,
  statusNames,
  timeAxis,
  type When,
} from '../lib/board';
import { useMessage } from '../lib/message';
import { Avatar, ClientPicture } from './Avatar';
import { WithStatus } from './StatusBadge';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const NAME_WIDTH = 160;
const HOUR_WIDTH = 110;

/** Names stay in view when the hours scroll. The extra space covers the edge of the page. */
const nameCell =
  'sticky -left-6 z-[4] -ml-6 w-[184px] flex-none bg-white pl-6 lg:-left-9 lg:-ml-9 lg:w-[196px] lg:pl-9';

const looks: Record<VisitStatus, string> = {
  done: 'border-transparent bg-fill [&_span]:text-soft',
  scheduled: 'border-[#e1e1e8] bg-white [&_span]:text-soft',
  in_progress: 'border-transparent bg-[#f0efff] text-[#33339f]',
  exception: 'border-transparent bg-review-fill text-review',
  late: 'border-transparent bg-alert-fill text-alert',
  missed: 'border-dashed border-[#df9c8b] bg-white text-alert',
};

interface TimelineProps {
  visits: BoardVisit[];
  timeZone: string;
  when: When;
  now: number;
  openId: string | null;
  onOpen: (id: string) => void;
}

/** The day as rows: one for each caregiver, with their visits placed by the planned time. */
export function Timeline({ visits, timeZone, when, now, openId, onOpen }: TimelineProps) {
  const news = useMessage();
  const axis = timeAxis(visits, timeZone);
  const share = (time: number) => ((time - axis.start) / (axis.end - axis.start)) * 100;
  const showNow = when === 'today' && now >= axis.start && now <= axis.end;

  // If the present is out of view, start there.
  const [startAt] = useState(showNow ? share(now) / 100 : 0);
  const scrollToNow = useCallback(
    (box: HTMLDivElement | null) => {
      if (!box) return;
      const present = NAME_WIDTH + startAt * (box.scrollWidth - NAME_WIDTH);
      if (present > box.clientWidth * 0.8) box.scrollLeft = present - box.clientWidth / 2;
    },
    [startAt],
  );

  return (
    <div
      ref={scrollToNow}
      className="-mx-6 overflow-x-auto px-6 pb-2 [scrollbar-color:#cfcfd8_transparent] [scrollbar-width:thin] lg:-mx-9 lg:px-9"
    >
      <div
        className="relative isolate"
        style={{ minWidth: NAME_WIDTH + ((axis.end - axis.start) / HOUR) * HOUR_WIDTH }}
      >
        <div aria-hidden="true" className="flex h-[34px] text-[13px] text-soft">
          {/* Cut short on the right, so the first hour is not half covered. */}
          <div className={`${nameCell} [clip-path:inset(0_20px_0_0)]`} />
          <div className="relative flex-1">
            {axis.hours
              .filter(({ time }) => !showNow || Math.abs(time - now) >= 25 * MINUTE)
              .map(({ time, label }) => (
                <span
                  key={time}
                  className="absolute -translate-x-1/2 whitespace-nowrap"
                  style={{ left: `${share(time)}%` }}
                >
                  {label}
                </span>
              ))}
          </div>
        </div>

        <ul className="border-b border-hair">
          {byCaregiver(visits).map((day) => {
            const doing = doingNow(day, when, timeZone);
            return (
              <li key={day.caregiver.id} className="flex h-[72px] border-t border-hair">
                <div className={`${nameCell} flex items-center gap-2.5 leading-snug`}>
                  <Avatar person={day.caregiver} />
                  <div className="whitespace-nowrap">
                    <b className="block font-semibold">{day.caregiver.name}</b>
                    <span className={`text-[13px] ${doing.alert ? 'text-alert' : 'text-soft'}`}>
                      {doing.text}
                    </span>
                  </div>
                </div>
                <div className="relative flex-1">
                  {day.visits.map((visit) => (
                    <VisitBlock
                      key={visit.id}
                      visit={visit}
                      timeZone={timeZone}
                      now={now}
                      left={share(Date.parse(visit.scheduledStart))}
                      right={share(Date.parse(visit.scheduledEnd))}
                      isOpen={visit.id === openId}
                      isNews={visit.id === news?.visitId}
                      onOpen={onOpen}
                    />
                  ))}
                </div>
              </li>
            );
          })}
        </ul>

        {showNow ? (
          <div
            className="pointer-events-none absolute inset-y-0 right-0"
            style={{ left: NAME_WIDTH }}
          >
            <div
              className="absolute top-[30px] bottom-0 w-0.5 -translate-x-1/2 bg-ink"
              style={{ left: `${share(now)}%` }}
            />
            <b
              className="absolute top-0.5 -translate-x-1/2 rounded-full bg-ink px-2.5 py-[3px] text-[13px] font-semibold text-white"
              style={{ left: `${share(now)}%` }}
            >
              <span className="sr-only">Now </span>
              {clockIn(timeZone, new Date(now))}
            </b>
          </div>
        ) : null}
      </div>
    </div>
  );
}

interface VisitBlockProps {
  visit: BoardVisit;
  timeZone: string;
  now: number;
  /** Where the visit starts and ends, in percent of the hours shown. */
  left: number;
  right: number;
  isOpen: boolean;
  isNews: boolean;
  onOpen: (id: string) => void;
}

function VisitBlock(props: VisitBlockProps) {
  const { visit, timeZone, now, left, right, isOpen, isNews, onOpen } = props;
  const start = Date.parse(visit.scheduledStart);
  const end = Date.parse(visit.scheduledEnd);
  const look = lookOf(visit);
  const clock = (time: number) => clockIn(timeZone, new Date(time));
  const passed = Math.max(0, Math.min(100, ((now - start) / (end - start)) * 100));

  return (
    <button
      type="button"
      onClick={() => {
        onOpen(visit.id);
      }}
      aria-pressed={isOpen}
      aria-label={`${visit.client.name}, ${clock(start)} to ${clock(end)}, ${statusNames[look]}`}
      className={`absolute inset-y-2 z-[1] flex cursor-pointer items-center gap-2 overflow-hidden rounded-[14px] border-[1.5px] pr-0.5 pl-1.5 text-left leading-tight transition hover:z-[2] hover:-translate-y-px hover:shadow-[0_6px_16px_-8px_#19192259] aria-pressed:border-2 aria-pressed:border-solid aria-pressed:border-ink ${
        looks[look]
      } ${isNews ? 'animate-news' : ''}`}
      style={{ left: `calc(${left}% + 2px)`, width: `calc(${right - left}% - 4px)` }}
    >
      {look === 'in_progress' ? (
        <i className="absolute inset-y-0 left-0 bg-[#dfddff]" style={{ width: `${passed}%` }} />
      ) : null}
      <WithStatus status={look}>
        <ClientPicture client={visit.client} className="size-[30px] rounded-[9px]" />
      </WithStatus>
      <div className="relative whitespace-nowrap">
        <b className="block text-sm font-semibold">{firstName(visit.client.name)}</b>
        <span className="text-[13px]">{shortStatus(visit, timeZone, now)}</span>
      </div>
    </button>
  );
}
