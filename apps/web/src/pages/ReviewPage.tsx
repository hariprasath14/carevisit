import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import {
  todayIn,
  type ConfirmedNote,
  type ReviewQueue,
  type VisitCheck,
  type VisitDetail,
} from '@carevisit/shared';
import { ApproveForm } from '../components/ApproveForm';
import { ClientPicture } from '../components/Avatar';
import { Button } from '../components/Button';
import { ConcernReview } from '../components/ConcernReview';
import { FrontDoor } from '../components/FrontDoor';
import { LoadProblem } from '../components/LoadProblem';
import {
  FullVisitButton,
  ReviewCaregiver,
  ReviewFact,
  ReviewSection,
} from '../components/ReviewParts';
import { WithStatus } from '../components/StatusBadge';
import { TimesPicture } from '../components/TimesPicture';
import {
  dayName,
  distanceText,
  firstName,
  lookOf,
  reasonNames,
  serviceNames,
  timeIn,
} from '../lib/board';
import { say } from '../lib/message';
import {
  checkToShow,
  concernLine,
  concernKey,
  problemsInOrder,
  problemTitle,
  queueLine,
} from '../lib/review';
import { useReviewQueue } from '../lib/review-queue';
import { useNow } from '../lib/use-now';

// The map library is only loaded when a problem needs it.
const PlaceMap = lazy(() => import('../components/PlaceMap'));

/** Not a client. Only a picture for when nothing is left to do. */
const quietDoor = { id: 'all done', address: '12' };

interface Item {
  /** Also in the page address. One visit can have both a problem and a concern. */
  key: string;
  visit: VisitDetail;
  /** The note with the concern, or null for a check-in problem. */
  note: ConfirmedNote | null;
}

/** Everything that needs the office, one at a time: check-in problems, then concerns from notes. */
export function ReviewPage({ timeZone }: { timeZone: string }) {
  const now = useNow();
  const queue = useReviewQueue();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const title = useRef<HTMLHeadingElement>(null);
  // Stays on the same one when another joins the list above it.
  const [shownKey, setShownKey] = useState<string | null>(null);

  const { problems, concerns } = itemsOf(queue.data);
  const items = [...problems, ...concerns];
  const find = (key: string | null) => items.find((item) => item.key === key);
  const shown = find(params.get('item')) ?? find(shownKey) ?? items[0];
  if (shown && shown.key !== shownKey) setShownKey(shown.key);
  useSayChanged(shown?.note ? undefined : shown?.visit);

  const select = (key: string | null) => {
    setParams(
      (old) => {
        if (key) old.set('item', key);
        else old.delete('item');
        return old;
      },
      { replace: true },
    );
  };
  const onSettled = () => {
    select(null);
    title.current?.focus();
  };

  return (
    // On a wide window the title and the list stay, and only the visit scrolls.
    <div className="md:flex md:h-full md:flex-col">
      <title>Needs review · CareVisit</title>
      <h1 ref={title} tabIndex={-1} className="text-3xl font-semibold tracking-tight outline-none">
        {queue.data ? headline(items.length) : 'Needs review'}
      </h1>
      {!queue.data ? (
        <div className="mt-2 text-soft">
          {queue.isError ? (
            <LoadProblem
              error={queue.error}
              text="The list could not be loaded."
              onRetry={() => void queue.refetch()}
            />
          ) : (
            <p>Loading the list</p>
          )}
        </div>
      ) : shown ? (
        <div className="mt-6 grid gap-x-5 gap-y-7 md:-mb-7 md:min-h-0 md:flex-1 md:grid-cols-[minmax(224px,274px)_minmax(0,1fr)] md:grid-rows-[minmax(0,1fr)] lg:grid-cols-[minmax(264px,344px)_minmax(0,1fr)]">
          <section className="-ml-3 px-3 md:part-scroll md:pb-7">
            {[
              { name: 'Check-in problems', rows: problems },
              { name: 'Concerns from notes', rows: concerns },
            ].map(({ name, rows }) =>
              rows.length > 0 ? (
                <div key={name} className="mb-6 last:mb-0">
                  <h2 className="mb-1.5 text-base font-semibold">{name}</h2>
                  <ul className="-mx-3">
                    {rows.map((item) => (
                      <li key={item.key}>
                        <Row
                          item={item}
                          line={
                            item.note
                              ? concernLine(item.note, timeZone, now)
                              : queueLine(item.visit, timeZone, now)
                          }
                          isShown={item === shown}
                          onSelect={select}
                        />
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null,
            )}
          </section>
          {shown.note ? (
            <ConcernReview
              key={shown.key}
              visit={shown.visit}
              note={shown.note}
              timeZone={timeZone}
              now={now}
              onSeen={onSettled}
            />
          ) : (
            <Problem
              // Starts again if the visit changes, so nobody approves something they have not seen.
              key={versionOf(shown.visit)}
              visit={shown.visit}
              timeZone={timeZone}
              now={now}
              onApproved={onSettled}
            />
          )}
        </div>
      ) : (
        <div className="max-w-[760px]">
          <p className="mt-2 mb-6 text-soft">
            New check-in problems and concerns will appear here.
          </p>
          <FrontDoor client={quietDoor} open className="mb-6 h-[340px] w-full rounded-3xl" />
          <Button onClick={() => void navigate('/')}>Back to today</Button>
        </div>
      )}
    </div>
  );
}

function itemsOf(queue: ReviewQueue | undefined): { problems: Item[]; concerns: Item[] } {
  return {
    problems: (queue?.visits ?? []).map((visit) => ({ key: visit.id, visit, note: null })),
    concerns: (queue?.concerns ?? []).flatMap((visit) =>
      visit.note?.status === 'confirmed'
        ? [{ key: concernKey(visit.id), visit, note: visit.note }]
        : [],
    ),
  };
}

interface RowProps {
  item: Item;
  line: string;
  isShown: boolean;
  onSelect: (key: string) => void;
}

const Row = ({ item: { key, visit }, line, isShown, onSelect }: RowProps) => (
  <button
    type="button"
    aria-pressed={isShown}
    onClick={() => {
      onSelect(key);
    }}
    className="flex w-full cursor-pointer items-center gap-3.5 rounded-2xl px-3 py-[11px] text-left hover:bg-[#fafafb] focus-visible:-outline-offset-3 aria-pressed:bg-fill"
  >
    <WithStatus status={lookOf(visit)}>
      <ClientPicture client={visit.client} className="size-11 rounded-[13px]" />
    </WithStatus>
    <span className="min-w-0">
      <span className="block font-semibold">{visit.client.name}</span>
      <span className="block text-sm text-soft">{line}</span>
    </span>
  </button>
);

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
  return count === 1 ? '1 thing needs your eye' : `${count} things need your eye`;
}

interface ProblemProps {
  visit: VisitDetail;
  timeZone: string;
  now: number;
  onApproved: () => void;
}

/** What happened at one visit, and what the office decides. */
function Problem({ visit, timeZone, now, onApproved }: ProblemProps) {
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
    <ReviewSection name={visit.client.name}>
      {onMap ? (
        <Suspense fallback={<div className="h-[320px] rounded-3xl bg-fill" />}>
          <PlaceMap visit={visit} check={onMap} />
        </Suspense>
      ) : (
        <TimesPicture visit={visit} timeZone={timeZone} now={now} />
      )}
      <h2 className="mt-6 text-[22px] font-semibold tracking-tight">{problemTitle(main, visit)}</h2>
      {others.map((type) => (
        <p key={type} className="mt-1.5 font-medium text-review">
          {problemTitle(type, visit)}
        </p>
      ))}
      <ReviewCaregiver caregiver={caregiver} />
      <dl className="mt-[18px]">
        {said.size > 0 ? (
          <ReviewFact name={`${firstName(caregiver.name)} said`}>
            {[...said].map((words) => `“${words}”`).join(' ')}
          </ReviewFact>
        ) : null}
        <ReviewFact name="Visit">
          {serviceNames[visit.serviceType]}, {time(visit.scheduledStart)} –{' '}
          {time(visit.scheduledEnd)}
          <span className="block text-soft">
            {dayName(todayIn(timeZone, new Date(visit.scheduledStart)))}
          </span>
        </ReviewFact>
        {visit.checkedInAt ? (
          <ReviewFact name="Checked in">
            {time(visit.checkedInAt)}
            {place('check_in')}
          </ReviewFact>
        ) : null}
        <ReviewFact name="Checked out">
          {visit.checkedOutAt
            ? `${time(visit.checkedOutAt)}${place('check_out')}`
            : visit.problems.includes('missing_check_out')
              ? 'Not recorded'
              : 'Still there'}
        </ReviewFact>
      </dl>
      <FullVisitButton visitId={visit.id} />
      <ApproveForm visit={visit} problem={main} timeZone={timeZone} onApproved={onApproved} />
    </ReviewSection>
  );
}
