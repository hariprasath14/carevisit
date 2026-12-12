import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useId, useState, type SubmitEvent } from 'react';
import {
  ApiError,
  clock24In,
  nearestTime,
  timesProblem,
  type ApproveVisit,
  type ExceptionType,
  type ReviewQueue,
  type VisitDetail,
} from '@carevisit/shared';
import { api } from '../lib/api';
import { firstName } from '../lib/board';
import { say } from '../lib/message';
import { quickReasons } from '../lib/review';
import { reviewKey } from '../lib/review-queue';
import { Button } from './Button';
import { TextArea, TextField } from './Field';

const timeProblems = {
  future: 'A time can’t be later than now.',
  order: 'Check-out must be after check-in.',
  far: 'These times are too far from the planned visit.',
};

const statusOf = (error: Error) => (error instanceof ApiError ? error.status : undefined);

function saveProblem(error: Error): string {
  if (statusOf(error) === null) return 'CareVisit can’t be reached. Nothing was saved. Try again.';
  if (statusOf(error) === 409) return 'Nothing was saved, because this visit has just changed.';
  return 'This could not be saved. Try again.';
}

interface ApproveFormProps {
  visit: VisitDetail;
  /** The problem the page is about. */
  problem: ExceptionType;
  timeZone: string;
  onApproved: () => void;
}

/** Approves a visit, with the right times if the recorded ones are wrong. Always with a reason. */
export function ApproveForm({ visit, problem, timeZone, onApproved }: ApproveFormProps) {
  const client = useQueryClient();
  const headingId = useId();
  const forgot = !visit.checkedOutAt && visit.problems.includes('missing_check_out');
  // While the caregiver is still there, there is no end to correct.
  const hasEnd = forgot || visit.checkedOutAt !== null;
  const recorded = {
    in: clock24In(timeZone, new Date(visit.checkedInAt ?? visit.scheduledStart)),
    out: clock24In(timeZone, new Date(visit.checkedOutAt ?? visit.scheduledEnd)),
  };
  const [reason, setReason] = useState('');
  const [correcting, setCorrecting] = useState(forgot);
  const [typed, setTyped] = useState(recorded);
  const [wrongTime, setWrongTime] = useState<string | null>(null);

  const approve = useMutation({
    mutationFn: (body: ApproveVisit) => api.approveVisit(visit.id, body),
    onSuccess: async (saved) => {
      // An older list that is still on its way would bring the visit back for a moment.
      await client.cancelQueries({ queryKey: reviewKey });
      client.setQueryData<ReviewQueue>(
        reviewKey,
        (old) => old && { visits: old.visits.filter(({ id }) => id !== saved.id) },
      );
      client.setQueryData(['visit', saved.id], saved);
      void client.invalidateQueries();
      const whose = `${firstName(saved.client.name)}’s visit is approved`;
      say(saved.status === 'done' ? `${whose} and marked done.` : `${whose}.`);
      onApproved();
    },
    onError: (error) => {
      // Someone else may have approved it. Then it leaves the list, and this form with it.
      if (statusOf(error) === 409) {
        say(`Nothing was saved. ${firstName(visit.client.name)}’s visit has just changed.`);
      }
      void client.invalidateQueries({ queryKey: reviewKey });
    },
  });

  /** The times the office changed. A time left alone keeps its recorded seconds. */
  const corrections = (): Pick<ApproveVisit, 'checkedInAt' | 'checkedOutAt'> => {
    const changed: ReturnType<typeof corrections> = {};
    if (!correcting) return changed;
    const near = (clock: string, planned: string) =>
      nearestTime(timeZone, clock, new Date(planned)).toISOString();
    if (typed.in !== recorded.in) changed.checkedInAt = near(typed.in, visit.scheduledStart);
    if (hasEnd && (forgot || typed.out !== recorded.out)) {
      changed.checkedOutAt = near(typed.out, visit.scheduledEnd);
    }
    return changed;
  };

  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    const changed = corrections();
    if (changed.checkedInAt || changed.checkedOutAt) {
      const end = changed.checkedOutAt ?? visit.checkedOutAt;
      const found = timesProblem(
        {
          scheduledStart: new Date(visit.scheduledStart),
          checkedInAt: new Date(changed.checkedInAt ?? visit.checkedInAt ?? visit.scheduledStart),
          checkedOutAt: end ? new Date(end) : null,
        },
        new Date(),
      );
      if (found) {
        setWrongTime(timeProblems[found]);
        return;
      }
    }
    approve.mutate({ reason: reason.trim(), problems: visit.problems, ...changed });
  };

  const type = (change: Partial<typeof typed>) => {
    setTyped({ ...typed, ...change });
    setWrongTime(null);
  };
  const ready = reason.trim() !== '' && (!correcting || (typed.in !== '' && typed.out !== ''));
  const problemText = wrongTime ?? (approve.error && saveProblem(approve.error));

  return (
    <form
      onSubmit={submit}
      aria-labelledby={headingId}
      className="mt-5 border-t border-hair pt-[22px]"
    >
      <h3 id={headingId} className="mb-1 text-base font-semibold">
        {forgot
          ? 'When did the visit end?'
          : correcting
            ? 'What are the right times?'
            : 'Is this visit OK?'}
      </h3>
      {correcting ? (
        <div className="mt-3 mb-5 flex gap-3.5 [&>div]:w-[150px]">
          {forgot ? null : (
            <TextField
              label="Check-in"
              type="time"
              value={typed.in}
              invalid={wrongTime !== null}
              onChange={(event) => {
                type({ in: event.target.value });
              }}
            />
          )}
          {hasEnd ? (
            <TextField
              label="Check-out"
              type="time"
              value={typed.out}
              invalid={wrongTime !== null}
              onChange={(event) => {
                type({ out: event.target.value });
              }}
            />
          ) : null}
        </div>
      ) : null}
      <TextArea
        label="Give a reason. It’s saved in the visit history."
        placeholder="Or write your own"
        maxLength={300}
        value={reason}
        onChange={(event) => {
          setReason(event.target.value);
        }}
      >
        <div className="my-3 flex flex-wrap gap-2">
          {quickReasons(problem, visit).map((text) => (
            <button
              key={text}
              type="button"
              aria-pressed={reason === text}
              onClick={() => {
                setReason(text);
              }}
              className="min-h-[38px] cursor-pointer rounded-full border-[1.5px] border-line px-3.5 text-sm font-medium hover:border-ink aria-pressed:border-ink aria-pressed:bg-fill"
            >
              {text}
            </button>
          ))}
        </div>
      </TextArea>
      {problemText ? (
        <p role="alert" className="mt-3 font-medium text-alert">
          {problemText}
        </p>
      ) : null}
      <div className="mt-3.5 flex flex-wrap items-center gap-x-5 gap-y-2.5">
        <Button type="submit" disabled={!ready} busy={approve.isPending}>
          {correcting ? 'Save times and approve' : 'Approve visit'}
        </Button>
        {forgot ? null : (
          <button
            type="button"
            onClick={() => {
              setCorrecting(!correcting);
              type(recorded);
            }}
            className="min-h-11 cursor-pointer font-medium underline underline-offset-4"
          >
            {correcting ? 'Keep the recorded times' : 'Correct the times'}
          </button>
        )}
      </div>
    </form>
  );
}
