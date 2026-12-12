import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { todayIn, type VisitCheck, type VisitDetail } from '@carevisit/shared';
import { ApproveForm } from '../components/ApproveForm';
import { Button } from '../components/Button';
import { ClientDoor } from '../components/ClientDoor';
import { FrontDoor } from '../components/FrontDoor';
import { LoadProblem } from '../components/LoadProblem';
import { TimesPicture } from '../components/TimesPicture';
import { dayName, distanceText, firstName, reasonNames, serviceNames, timeIn } from '../lib/board';
import { say } from '../lib/message';
import { useOpenVisit } from '../lib/open-visit';
import { checkToShow, problemsInOrder, problemTitle, queueLine } from '../lib/review';
import { useReviewQueue } from '../lib/review-queue';
import { useNow } from '../lib/use-now';

// The map library is only loaded when a problem needs it.
const PlaceMap = lazy(() => import('../components/PlaceMap'));

/** Not a client. Only a picture for when nothing is left to do. */
const quietDoor = { id: 'all done', address: '12' };

/** Every visit with a problem, one at a time: what happened, then approve or correct it. */
export function ReviewPage({ timeZone }: { timeZone: string }) {
  const now = useNow();
  const queue = useReviewQueue();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const title = useRef<HTMLHeadingElement>(null);
  // Stays on the same visit when another one joins the list above it.
  const [shownId, setShownId] = useState<string | null>(null);

  const visits = queue.data?.visits ?? [];
  const find = (id: string | null) => visits.find((visit) => visit.id === id);
  const shown = find(params.get('item')) ?? find(shownId) ?? visits[0];
  if (shown && shown.id !== shownId) setShownId(shown.id);
  useSayChanged(shown);

  const select = (id: string | null) => {
    setParams(
      (old) => {
        if (id) old.set('item', id);
        else old.delete('item');
        return old;
      },
      { replace: true },
    );
  };

  return (
    // On a wide window the title and the list stay, and only the visit scrolls.
    <div className="md:flex md:h-full md:flex-col">
      <title>Needs review · CareVisit</title>
      <h1 ref={title} tabIndex={-1} className="text-3xl font-semibold tracking-tight outline-none">
        {queue.data ? headline(visits.length) : 'Needs review'}
      </h1>
      {!queue.data ? (
        <div className="mt-2 text-soft">
          {queue.isError ? (
            <LoadProblem
              error={queue.error}
              text="The visits could not be loaded."
              onRetry={() => void queue.refetch()}
            />
          ) : (
            <p>Loading the visits</p>
          )}
        </div>
      ) : shown ? (
        <div className="mt-6 grid gap-x-5 gap-y-7 md:-mb-7 md:min-h-0 md:flex-1 md:grid-cols-[minmax(224px,274px)_minmax(0,1fr)] md:grid-rows-[minmax(0,1fr)] lg:grid-cols-[minmax(264px,344px)_minmax(0,1fr)]">
          <section className="-ml-3 px-3 md:part-scroll md:pb-7">
            <h2 className="mb-1.5 text-base font-semibold">Check-in problems</h2>
            <ul className="-mx-3">
              {visits.map((visit) => (
                <li key={visit.id}>
                  <button
                    type="button"
                    aria-pressed={visit === shown}
                    onClick={() => {
                      select(visit.id);
                    }}
                    className="flex w-full cursor-pointer items-center gap-3.5 rounded-2xl px-3 py-[11px] text-left hover:bg-[#fafafb] aria-pressed:bg-fill"
                  >
                    <ClientDoor visit={visit} className="h-12 w-9 rounded-[9px]" />
                    <span className="min-w-0">
                      <span className="block font-semibold">{visit.client.name}</span>
                      <span className="block text-sm text-soft">
                        {queueLine(visit, timeZone, now)}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
          <Problem
            // Starts again if the visit changes, so nobody approves something they have not seen.
            key={versionOf(shown)}
            visit={shown}
            timeZone={timeZone}
            now={now}
            onApproved={() => {
              select(null);
              title.current?.focus();
            }}
          />
        </div>
      ) : (
        <div className="max-w-[760px]">
          <p className="mt-2 mb-6 text-soft">New check-in problems will appear here.</p>
          <FrontDoor client={quietDoor} open className="mb-6 h-[340px] w-full rounded-3xl" />
          <Button onClick={() => void navigate('/')}>Back to today</Button>
        </div>
      )}
    </div>
  );
}

/** Changes when there is something new to look at in a visit. */
const versionOf = ({ id, checkedOutAt, problems }: VisitDetail) =>
  [id, checkedOutAt, ...problems].join();

/** Says why the form has started again, when the visit on the page changes. */
function useSayChanged(visit: VisitDetail | undefined): void {
  const before = useRef(visit);
  useEffect(() => {
    const old = before.current;
    before.current = visit;
    if (!old || !visit || old.id !== visit.id || versionOf(old) === versionOf(visit)) return;
    say(`${firstName(visit.client.name)}’s visit has just changed. Look at it again.`);
  }, [visit]);
}

function headline(count: number): string {
  if (count === 0) return 'You’re all caught up';
  return count === 1 ? '1 visit needs your eye' : `${count} visits need your eye`;
}

interface ProblemProps {
  visit: VisitDetail;
  timeZone: string;
  now: number;
  onApproved: () => void;
}

/** What happened at one visit, and what the office decides. */
function Problem({ visit, timeZone, now, onApproved }: ProblemProps) {
  const { open } = useOpenVisit();
  const [main, ...others] = problemsInOrder(visit);
  if (!main) return null;
  const { caregiver, checks } = visit;
  const onMap = checkToShow(visit, main);
  const time = (value: string) => timeIn(timeZone, new Date(value));
  const place = (type: VisitCheck['type']) => {
    const check = checks.find((one) => one.type === type);
    return check ? `, ${distanceText(check.distanceM)} from the door` : '';
  };
  // Often the same words at check-in and check-out.
  const said = new Set(
    checks.flatMap(({ reasonCode, reasonComment }) =>
      reasonCode ? [reasonComment ?? reasonNames[reasonCode]] : [],
    ),
  );

  return (
    <section
      aria-label={visit.client.name}
      className="md:part-scroll md:-mr-6 md:pr-6 md:pb-7 md:pl-3 lg:-mr-9 lg:pr-9"
    >
      <div className="max-w-[680px]">
        {onMap ? (
          <Suspense fallback={<div className="h-[320px] rounded-3xl bg-fill" />}>
            <PlaceMap visit={visit} check={onMap} />
          </Suspense>
        ) : (
          <TimesPicture visit={visit} timeZone={timeZone} now={now} />
        )}
        <h2 className="mt-6 text-[22px] font-semibold tracking-tight">
          {problemTitle(main, visit)}
        </h2>
        {others.map((type) => (
          <p key={type} className="mt-1.5 font-medium text-review">
            {problemTitle(type, visit)}
          </p>
        ))}
        <dl className="mt-[18px]">
          {said.size > 0 ? (
            <Fact name={`${firstName(caregiver.name)} said`}>
              {[...said].map((words) => `“${words}”`).join(' ')}
            </Fact>
          ) : null}
          <Fact name="Visit">
            {serviceNames[visit.serviceType]}, {time(visit.scheduledStart)} –{' '}
            {time(visit.scheduledEnd)}
            <span className="block text-soft">
              {dayName(todayIn(timeZone, new Date(visit.scheduledStart)))}
            </span>
          </Fact>
          {visit.checkedInAt ? (
            <Fact name="Checked in">
              {time(visit.checkedInAt)}
              {place('check_in')}
            </Fact>
          ) : null}
          <Fact name="Checked out">
            {visit.checkedOutAt
              ? `${time(visit.checkedOutAt)}${place('check_out')}`
              : visit.problems.includes('missing_check_out')
                ? 'Not recorded'
                : 'Still there'}
          </Fact>
          <Fact name="Caregiver">
            {caregiver.name}, {caregiver.phone}
          </Fact>
        </dl>
        <button
          type="button"
          onClick={() => {
            open(visit.id);
          }}
          className="mt-3 min-h-11 cursor-pointer font-medium underline underline-offset-4"
        >
          See the full visit
        </button>
        <ApproveForm visit={visit} problem={main} timeZone={timeZone} onApproved={onApproved} />
      </div>
    </section>
  );
}

const Fact = ({ name, children }: { name: string; children: ReactNode }) => (
  <div className="grid grid-cols-[112px_minmax(0,1fr)] border-t border-hair py-[11px] lg:grid-cols-[150px_minmax(0,1fr)]">
    <dt className="text-soft">{name}</dt>
    <dd>{children}</dd>
  </div>
);
