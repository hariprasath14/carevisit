import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type SubmitEvent } from 'react';
import {
  ApiError,
  concernsText,
  type ConfirmedNote,
  type ReviewQueue,
  type VisitDetail,
} from '@carevisit/shared';
import { api } from '../lib/api';
import { firstName } from '../lib/board';
import { say } from '../lib/message';
import { saidFacts, whenSaved } from '../lib/note';
import { nextSteps } from '../lib/review';
import { reviewKey } from '../lib/review-queue';
import { Button } from './Button';
import { TextArea } from './Field';
import { EnglishNote, OriginalNote } from './NoteSection';
import { QuickAnswers } from './QuickAnswers';
import { FullVisitButton, ReviewFact, ReviewSection } from './ReviewParts';

interface ConcernReviewProps {
  visit: VisitDetail;
  note: ConfirmedNote;
  timeZone: string;
  now: number;
  onSeen: () => void;
}

/** What a caregiver noticed at one visit, and what the office will do about it. */
export function ConcernReview({ visit, note, timeZone, now, onSeen }: ConcernReviewProps) {
  return (
    <ReviewSection name={visit.client.name}>
      <h2 className="mb-3 text-[22px] font-semibold tracking-tight">
        {concernsText(note.concerns.map(({ summary }) => summary))}
      </h2>
      <EnglishNote note={note} className="mb-[18px] text-[19px]" />
      <dl>
        <ReviewFact name="Client">{visit.client.name}</ReviewFact>
        <ReviewFact name="Noted by">
          {note.confirmedBy}, {whenSaved(timeZone, note.confirmedAt, now)}
        </ReviewFact>
        <ReviewFact name="Phone">{visit.caregiver.phone}</ReviewFact>
        {saidFacts(note).map(({ name, value }) => (
          <ReviewFact key={name} name={name}>
            {value}
          </ReviewFact>
        ))}
      </dl>
      <OriginalNote note={note} />
      <FullVisitButton visitId={visit.id} />
      <SeenForm visit={visit} noteId={note.id} onSeen={onSeen} />
    </ReviewSection>
  );
}

interface SeenFormProps {
  visit: VisitDetail;
  noteId: string;
  onSeen: () => void;
}

function SeenForm({ visit, noteId, onSeen }: SeenFormProps) {
  const client = useQueryClient();
  const [nextStep, setNextStep] = useState('');
  const see = useMutation({
    mutationFn: () => api.seeConcerns(noteId, { nextStep: nextStep.trim() || null }),
    onSuccess: async (saved) => {
      // An older list that is still on its way would bring the concern back for a moment.
      await client.cancelQueries({ queryKey: reviewKey });
      client.setQueryData<ReviewQueue>(
        reviewKey,
        (old) => old && { ...old, concerns: old.concerns.filter(({ id }) => id !== saved.id) },
      );
      client.setQueryData(['visit', saved.id], saved);
      void client.invalidateQueries();
      say(`Saved in ${firstName(saved.client.name)}’s visit history.`);
      onSeen();
    },
    onError: (error) => {
      if (!(error instanceof ApiError) || error.status !== 409) return;
      // It leaves the list now, and this form with it.
      say(
        `Nothing was saved. Somebody has already seen ${firstName(visit.client.name)}’s concern.`,
      );
      void client.invalidateQueries();
    },
  });

  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    see.mutate();
  };
  const isOffline = see.error instanceof ApiError && see.error.status === null;

  return (
    <form onSubmit={submit} className="mt-5 border-t border-hair pt-[22px]">
      <TextArea
        label="What will you do about it?"
        placeholder="Optional"
        maxLength={300}
        value={nextStep}
        onChange={(event) => {
          setNextStep(event.target.value);
        }}
      >
        <QuickAnswers answers={nextSteps} value={nextStep} onChoose={setNextStep} />
      </TextArea>
      {see.error ? (
        <p role="alert" className="mt-3 font-medium text-alert">
          {isOffline
            ? 'CareVisit can’t be reached. Nothing was saved. Try again.'
            : 'This could not be saved. Try again.'}
        </p>
      ) : null}
      <div className="mt-3.5">
        <Button type="submit" busy={see.isPending}>
          Mark as seen
        </Button>
      </div>
    </form>
  );
}
