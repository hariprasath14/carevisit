import { useState } from 'react';
import { ApiError, type VisitNote } from '@carevisit/shared';
import { useChangeNote, useConfirmNote } from './notes';
import { isOffline } from './visits';

/** Reading the draft, changing their own words, or changing only the English. */
export type ReviewMode = 'check' | 'words' | 'english';
export type ReviewProblem = 'offline' | 'not_saved' | 'changed';

function problemFrom(error: unknown): ReviewProblem | null {
  if (!error) return null;
  if (isOffline(error)) return 'offline';
  return error instanceof ApiError && error.status === 409 ? 'changed' : 'not_saved';
}

/** The caregiver checks a finished draft, changes what is wrong, and saves it for the office. */
export function useNoteReview(visitId: string, note: VisitNote | null) {
  const changing = useChangeNote(visitId);
  const confirming = useConfirmNote(visitId);
  const [mode, setMode] = useState<ReviewMode>('check');
  const [text, setText] = useState('');
  /** The places in the note's list of the worries that are not right. */
  const [leaveOut, setLeaveOut] = useState<number[]>([]);
  /** Stays open after the English was changed, so the new text is seen. */
  const [showsEnglish, setShowsEnglish] = useState(false);

  // A changed note is read again from the start.
  const [revision, setRevision] = useState(note?.revision);
  if (note && note.revision !== revision) {
    setRevision(note.revision);
    setMode('check');
  }
  // What was taken off stays off, but a worry that is new or says something else starts again.
  const worries = note?.concerns.map(({ type, summary, quote }) => [type, summary, quote].join());
  const [shownWorries, setShownWorries] = useState(worries);
  if (worries && worries.join() !== shownWorries?.join()) {
    setShownWorries(worries);
    const isOff = (worry: string) => leaveOut.some((place) => shownWorries?.[place] === worry);
    setLeaveOut(worries.flatMap((worry, i) => (isOff(worry) ? [i] : [])));
  }

  const before = (mode === 'english' ? note?.englishNote : note?.localNote) ?? '';
  const isChanged = mode !== 'check' && text.trim() !== before;
  const forget = () => {
    changing.reset();
    confirming.reset();
  };

  return {
    mode,
    text,
    setText,
    leaveOut,
    showsEnglish,
    isChanged,
    isBusy: changing.isPending || confirming.isPending,
    isSaved: confirming.isSuccess,
    problem: problemFrom(changing.error ?? confirming.error),
    /** Takes a worry off, or puts it back. */
    toggle: (place: number) => {
      setLeaveOut(
        leaveOut.includes(place) ? leaveOut.filter((one) => one !== place) : [...leaveOut, place],
      );
    },
    startChange: (what: 'words' | 'english') => {
      forget();
      setText((what === 'english' ? note?.englishNote : note?.localNote) ?? '');
      setShowsEnglish(what === 'english');
      setMode(what);
    },
    cancelChange: () => {
      forget();
      setMode('check');
    },
    sendChange: () => {
      if (!note) return;
      // Nothing to send, so nothing has to be written again.
      if (!isChanged) {
        setMode('check');
        return;
      }
      const words = mode === 'english' ? { englishNote: text } : { localNote: text };
      changing.mutate({ noteId: note.id, change: { revision: note.revision, ...words } });
    },
    save: () => {
      if (!note) return;
      forget();
      confirming.mutate({ noteId: note.id, input: { revision: note.revision, leaveOut } });
    },
  };
}

export type NoteReview = ReturnType<typeof useNoteReview>;
