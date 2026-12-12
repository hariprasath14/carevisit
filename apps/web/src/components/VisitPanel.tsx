import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { todayIn, type VisitCheck, type VisitDetail } from '@carevisit/shared';
import { api } from '../lib/api';
import {
  dayName,
  dayShort,
  distanceText,
  firstName,
  lookOf,
  minutesLate,
  problemName,
  reasonNames,
  REFRESH_MS,
  serviceNames,
  statusNames,
  timeIn,
} from '../lib/board';
import { say } from '../lib/message';
import { useOpenVisit } from '../lib/open-visit';
import { concernsText } from '../lib/note';
import { concernKey, historyText } from '../lib/review';
import { useNow } from '../lib/use-now';
import { Button } from './Button';
import { FrontDoor } from './FrontDoor';
import { Icon } from './Icon';
import { LoadProblem } from './LoadProblem';
import { NoteSection } from './NoteSection';
import { Fact, Heading, Small } from './PanelParts';
import { StatusBadge } from './StatusBadge';

/** One visit, sliding in from the right. Every page shares it. */
export function VisitPanel({ timeZone }: { timeZone: string }) {
  const { visitId, close } = useOpenVisit();
  const isOpen = visitId !== null;
  // Keeps the visit in view while the panel slides away.
  const [shownId, setShownId] = useState(visitId);
  if (visitId && visitId !== shownId) setShownId(visitId);

  const visit = useQuery({
    queryKey: ['visit', shownId],
    queryFn: ({ signal }) => api.visit(shownId ?? '', signal),
    enabled: isOpen,
    refetchInterval: REFRESH_MS,
  });

  const closeButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!isOpen) return;
    const before = document.activeElement;
    closeButton.current?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeButton.current?.click();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (before instanceof HTMLElement) before.focus({ preventScroll: true });
    };
  }, [isOpen]);

  return (
    <aside
      aria-label="Visit details"
      inert={!isOpen}
      className={`fixed inset-y-0 right-0 z-20 w-[min(440px,100vw)] bg-white shadow-[-24px_0_60px_-30px_#19192255] duration-350 ease-out ${
        isOpen
          ? 'transition-[translate]'
          : 'invisible translate-x-full transition-[translate,visibility]'
      }`}
    >
      <button
        ref={closeButton}
        type="button"
        onClick={close}
        aria-label="Close visit"
        className="absolute top-4 right-4 z-10 grid size-[42px] cursor-pointer place-items-center rounded-full bg-white shadow-[0_1px_6px_#1919222e]"
      >
        <Icon name="close" />
      </button>
      {visit.data ? (
        // Only this part scrolls, so the button above stays in reach.
        <div key={visit.data.id} className="part-scroll h-full">
          <Contents visit={visit.data} timeZone={timeZone} />
        </div>
      ) : (
        <div className="px-6 pt-24 text-soft">
          {visit.isError ? (
            <LoadProblem
              error={visit.error}
              text="This visit could not be loaded."
              onRetry={() => void visit.refetch()}
            />
          ) : (
            <p>Loading the visit</p>
          )}
        </div>
      )}
    </aside>
  );
}

function Contents({ visit, timeZone }: { visit: VisitDetail; timeZone: string }) {
  const { client, caregiver, checkedInAt, checkedOutAt, problems, status, note } = visit;
  const now = useNow();
  const navigate = useNavigate();
  const time = (value: string) => timeIn(timeZone, new Date(value));
  const name = firstName(caregiver.name);
  const left = checkedOutAt
    ? time(checkedOutAt)
    : problems.includes('missing_check_out')
      ? 'not recorded'
      : 'now';

  return (
    <>
      <FrontDoor client={client} open={status === 'in_progress'} className="h-[190px] w-full" />
      <div className="px-6 pt-6 pb-10">
        <h2 className="text-[26px] font-semibold tracking-tight">{client.name}</h2>
        <p className="mt-1 text-soft">{client.address}</p>

        {problems.length > 0 ? (
          <div className="mt-4 flex items-center justify-between gap-3.5 rounded-2xl bg-review-fill py-3 pr-3.5 pl-[18px] font-medium text-review">
            <span>{problems.map((type) => problemName(type, visit)).join(', ')}</span>
            <Button look="dark" onClick={() => void navigate(`/review?item=${visit.id}`)}>
              Review
            </Button>
          </div>
        ) : null}
        {note?.status === 'confirmed' && note.hasNewConcerns ? (
          <div className="mt-4 flex items-center justify-between gap-3.5 rounded-2xl bg-review-fill py-3 pr-3.5 pl-[18px] font-medium text-review">
            <span>{concernsText(note.concerns.map(({ summary }) => summary))}</span>
            <Button
              look="dark"
              onClick={() => void navigate(`/review?item=${concernKey(visit.id)}`)}
            >
              Review
            </Button>
          </div>
        ) : null}
        {status === 'late' || status === 'missed' ? (
          <div className="mt-4 flex items-center justify-between gap-3.5 rounded-2xl bg-alert-fill py-3 pr-3.5 pl-[18px] font-medium text-alert">
            <span>
              {status === 'late'
                ? `${name} is ${minutesLate(visit, now)} min late`
                : `${name} never checked in`}
            </span>
            <Button
              look="dark"
              onClick={() => {
                say(`${caregiver.name}: ${caregiver.phone}`);
              }}
            >
              Call {name}
            </Button>
          </div>
        ) : null}

        <Heading>Visit record</Heading>
        <dl>
          <Fact name="Status">
            <span className="inline-flex items-center gap-2">
              <StatusBadge status={lookOf(visit)} />
              {statusNames[lookOf(visit)]}
            </span>
          </Fact>
          <Fact name="Service">{serviceNames[visit.serviceType]}</Fact>
          <Fact name="Caregiver">
            {caregiver.name}
            <Small>{caregiver.phone}</Small>
          </Fact>
          <Fact name="Date">{dayName(todayIn(timeZone, new Date(visit.scheduledStart)))}</Fact>
          <Fact name="Planned">
            {time(visit.scheduledStart)} – {time(visit.scheduledEnd)}
          </Fact>
          <Fact name="Actual">
            {checkedInAt ? `${time(checkedInAt)} – ${left}` : 'Not checked in'}
          </Fact>
          {visit.checks.map((check) => (
            <Fact key={check.type} name={check.type === 'check_in' ? 'Check-in' : 'Check-out'}>
              <CheckPlace check={check} caregiver={name} />
            </Fact>
          ))}
        </dl>

        {visit.tasks.length > 0 ? (
          <>
            <Heading>Tasks</Heading>
            <ul>
              {visit.tasks.map(({ id, label, done }) => (
                <li
                  key={id}
                  className={`flex items-center gap-[11px] py-[5px] ${
                    done ? '' : 'text-soft [&_svg]:text-[#c9c9d1]'
                  }`}
                >
                  <Icon name={done ? 'done' : 'open'} size={20} />
                  {label}
                  <span className="sr-only">{done ? ', done' : ', not done'}</span>
                </li>
              ))}
            </ul>
          </>
        ) : null}
        {note ? <NoteSection note={note} caregiver={caregiver.name} timeZone={timeZone} /> : null}
        {checkedInAt ? <History visit={visit} timeZone={timeZone} /> : null}
      </div>
    </>
  );
}

/** What the phone recorded, and every change the office made since. */
function History({ visit, timeZone }: { visit: VisitDetail; timeZone: string }) {
  const { id, checkedOutAt, problems, note } = visit;
  const isNewConcern = note?.status === 'confirmed' && note.hasNewConcerns;
  // Asked for again when the visit changes.
  const history = useQuery({
    queryKey: ['history', id, checkedOutAt, problems, note?.status, isNewConcern],
    queryFn: ({ signal }) => api.visitHistory(id, signal),
  });
  if (!history.data) return null;
  const dayOf = (value: string) => todayIn(timeZone, new Date(value));
  return (
    <>
      <Heading>History</Heading>
      <ol>
        {history.data.entries.map((entry) => (
          <li
            key={`${entry.type} ${entry.at}`}
            className="grid grid-cols-[76px_minmax(0,1fr)] py-[7px]"
          >
            <span className="text-soft">
              {timeIn(timeZone, new Date(entry.at))}
              {dayOf(entry.at) === dayOf(visit.scheduledStart) ? null : (
                <span className="block text-sm">{dayShort(dayOf(entry.at))}</span>
              )}
            </span>
            <span className="wrap-anywhere">{historyText(entry, timeZone)}</span>
          </li>
        ))}
      </ol>
    </>
  );
}

/** Where the caregiver was, and why if they had to say. */
function CheckPlace({ check, caregiver }: { check: VisitCheck; caregiver: string }) {
  const { distanceM, accuracyM, reasonCode, reasonComment } = check;
  const said = reasonComment || (reasonCode ? reasonNames[reasonCode] : null);
  return (
    <>
      {distanceText(distanceM)} from the door
      <Small>GPS was right to within {distanceText(accuracyM)}</Small>
      {said ? (
        <Small>
          {caregiver} said: “{said}”
        </Small>
      ) : null}
    </>
  );
}
