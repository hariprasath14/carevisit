import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Fragment, useState } from 'react';
import {
  hoursFileName,
  hoursText,
  sumHours,
  type HoursReport as Report,
  type ReportFilter,
  type WorkedVisit,
} from '@carevisit/shared';
import { api } from '../lib/api';
import { countText, dayColumn, timeIn } from '../lib/board';
import { useDownload } from '../lib/download';
import { useOpenVisit } from '../lib/open-visit';
import { differenceText, everybodysHours } from '../lib/report';
import { timesText } from '../lib/visit-list';
import { Avatar } from './Avatar';
import { Button } from './Button';
import { Icon } from './Icon';
import { Loaded, Nothing, PageContent } from './Page';
import { StatusBadge } from './StatusBadge';
import { Cell, Head, OpenRow, RowButton, Table } from './Table';

/** Planned and worked hours of each caregiver, for payroll. */
export function HoursReport({ filter, timeZone }: { filter: ReportFilter; timeZone: string }) {
  const download = useDownload();
  const query = useQuery({
    queryKey: ['hours', filter],
    queryFn: ({ signal }) => api.hours(filter, signal),
    placeholderData: keepPreviousData,
  });
  return (
    <Loaded query={query} what="hours">
      {(report, isOld) => {
        const { planned, worked, toReview } = everybodysHours(report);
        if (report.caregivers.length === 0) {
          return (
            <Nothing>
              No finished visits in these days. Try other days or clear the filters.
            </Nothing>
          );
        }
        return (
          <>
            <div className="mt-[18px] mb-2.5 flex flex-wrap items-center justify-between gap-x-7 gap-y-3">
              <div>
                <p className="text-xl font-semibold tracking-tight">
                  {hoursText(worked)} worked of {hoursText(planned)} planned
                </p>
                <p className="mt-0.5 text-soft">
                  {toReview > 0
                    ? `${countText(toReview, 'visit')} not counted until you review ${toReview === 1 ? 'it' : 'them'}.`
                    : 'Every visit is counted.'}
                </p>
              </div>
              <Button
                busy={download.isPending}
                disabled={isOld || worked === 0}
                onClick={() => {
                  download.mutate({
                    name: hoursFileName(filter),
                    load: () => api.hoursFile(filter),
                  });
                }}
              >
                Download for payroll
              </Button>
            </div>
            <PageContent key={`${report.from} ${report.to}`} isOld={isOld}>
              <HoursTable report={report} timeZone={timeZone} />
            </PageContent>
          </>
        );
      }}
    </Loaded>
  );
}

function HoursTable({ report, timeZone }: { report: Report; timeZone: string }) {
  const { open } = useOpenVisit();
  const [openId, setOpenId] = useState<string | null>(null);
  const sums = report.caregivers.map(({ visits }) => sumHours(visits));
  const most = Math.max(1, ...sums.flatMap(({ planned, worked }) => [planned, worked]));
  const all = everybodysHours(report);
  return (
    <Table>
      <thead>
        <tr>
          <Head>Caregiver</Head>
          <Head className="w-[34%] text-left">
            <span className="flex gap-[18px]">
              <span className="flex items-center gap-[7px]">
                <span className="size-[11px] rounded-[3px] border-[1.5px] border-[#b4b4be]" />
                Planned
              </span>
              <span className="flex items-center gap-[7px]">
                <span className="size-[11px] rounded-[3px] bg-[#85879c]" />
                Worked
              </span>
            </span>
          </Head>
          <Head className="text-right">Planned</Head>
          <Head className="text-right">Worked</Head>
          <Head className="text-right">Difference</Head>
          <Head>Ready for payroll</Head>
        </tr>
      </thead>
      <tbody>
        {report.caregivers.map(({ caregiver, visits }) => {
          const { planned, worked, toReview } = sumHours(visits);
          const isOpen = openId === caregiver.id;
          return (
            <Fragment key={caregiver.id}>
              <OpenRow
                onClick={() => {
                  setOpenId(isOpen ? null : caregiver.id);
                }}
              >
                <Cell>
                  <RowButton aria-expanded={isOpen} className="min-h-[38px] font-semibold">
                    <span className={`text-soft transition-transform ${isOpen ? 'rotate-90' : ''}`}>
                      <Icon name="right" size={18} />
                    </span>
                    <Avatar person={caregiver} />
                    {caregiver.name}
                  </RowButton>
                </Cell>
                <Cell>
                  <span className="relative block h-3.5 max-w-[420px]">
                    <span
                      className="absolute inset-y-0 left-0 rounded border-[1.5px] border-[#b4b4be]"
                      style={{ width: `${(planned / most) * 100}%` }}
                    />
                    <span
                      className="absolute inset-y-[3px] left-[3px] rounded-[2px] bg-[#85879c]"
                      style={{ width: `calc(${(worked / most) * 100}% - 6px)` }}
                    />
                  </span>
                </Cell>
                <Cell className="text-right">{hoursText(planned)}</Cell>
                <Cell className="text-right font-semibold">{hoursText(worked)}</Cell>
                <Cell className="text-right">
                  <Difference minutes={worked - planned} />
                </Cell>
                <Cell>
                  <span className="flex items-center gap-2">
                    <StatusBadge status={toReview > 0 ? 'exception' : 'done'} />
                    {toReview > 0 ? `${toReview} to review` : 'Ready'}
                  </span>
                </Cell>
              </OpenRow>
              {isOpen
                ? visits.map((visit) => (
                    <VisitRow key={visit.visitId} visit={visit} timeZone={timeZone} onOpen={open} />
                  ))
                : null}
            </Fragment>
          );
        })}
      </tbody>
      <tfoot className="font-semibold">
        <tr>
          <Cell>Everyone</Cell>
          <Cell />
          <Cell className="text-right">{hoursText(all.planned)}</Cell>
          <Cell className="text-right">{hoursText(all.worked)}</Cell>
          <Cell className="text-right">
            <Difference minutes={all.worked - all.planned} />
          </Cell>
          <Cell />
        </tr>
      </tfoot>
    </Table>
  );
}

function Difference({ minutes }: { minutes: number }) {
  const { text, isMuchLess } = differenceText(minutes);
  return (
    <span className={isMuchLess ? 'text-alert' : minutes === 0 ? 'text-soft' : ''}>{text}</span>
  );
}

const none = <span className="text-soft">–</span>;

interface VisitRowProps {
  visit: WorkedVisit;
  timeZone: string;
  onOpen: (id: string) => void;
}

/** One of a caregiver's visits, under their own row. */
function VisitRow({ visit, timeZone, onOpen }: VisitRowProps) {
  const { date, client, start, end, plannedMinutes, minutes } = visit;
  const cell = 'bg-[#fafafb] py-1.5! text-sm';
  return (
    <OpenRow
      onClick={() => {
        onOpen(visit.visitId);
      }}
    >
      <Cell className={`${cell} pl-[29px]`}>
        <RowButton className="min-h-8">
          {dayColumn(date)}, {client.name}
        </RowButton>
      </Cell>
      <Cell className={cell}>
        {!start ? (
          <span className="text-alert">Missed</span>
        ) : end ? (
          `Was there ${timesText(timeZone, start, end)}`
        ) : (
          `Came at ${timeIn(timeZone, new Date(start))}, no check-out`
        )}
      </Cell>
      <Cell className={`${cell} text-right`}>{hoursText(plannedMinutes)}</Cell>
      <Cell className={`${cell} text-right`}>{minutes === null ? none : hoursText(minutes)}</Cell>
      <Cell className={`${cell} text-right`}>
        {minutes === null ? none : <Difference minutes={minutes - plannedMinutes} />}
      </Cell>
      <Cell className={cell}>
        {minutes === null ? (
          <span className="flex items-center gap-2">
            <StatusBadge status="exception" />
            To review
          </span>
        ) : null}
      </Cell>
    </OpenRow>
  );
}
