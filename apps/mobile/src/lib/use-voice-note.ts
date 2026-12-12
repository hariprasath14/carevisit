import { useState } from 'react';
import type { NoteProblem, VisitNote } from '@carevisit/shared';
import {
  isBeingWritten,
  sendProblem,
  useNote,
  useRetryNote,
  useSendNote,
  type SendProblem,
} from './notes';

export type VoiceNoteProblem = SendProblem | NoteProblem | 'denied' | 'recorder';

/** What the panel shows. */
export type VoiceNoteStep =
  | { name: 'record' }
  | { name: 'sending' }
  | { name: 'writing' }
  | { name: 'check'; note: VisitNote }
  | { name: 'saved'; note: VisitNote; at: string }
  | { name: 'problem'; problem: SendProblem | NoteProblem };

/** Record a note, or check the draft. Null when nothing is left to do now. */
export type NoteToDo = 'record' | 'check' | null;

/** One visit's voice note, from the recording to the saved note. */
export function useVoiceNote(visitId: string, hasStarted: boolean) {
  const { data: note } = useNote(visitId, hasStarted);
  const sending = useSendNote(visitId);
  const retrying = useRetryNote(visitId);
  const [isOpen, setIsOpen] = useState(false);
  /** True while the caregiver records again, instead of the note they already have. */
  const [isAgain, setIsAgain] = useState(false);

  const stepNow = (): VoiceNoteStep | null => {
    if (sending.isSending) return { name: 'sending' };
    if (isAgain) return { name: 'record' };
    if (sending.unsent) return { name: 'problem', problem: sendProblem(sending.error) };
    if (!note) return null;
    if (note.confirmedAt) return { name: 'saved', note, at: note.confirmedAt };
    if (note.progress === 'ready') return { name: 'check', note };
    if (retrying.isPending || isBeingWritten(note)) return { name: 'writing' };
    const problem = retrying.error ? sendProblem(retrying.error) : (note.problem ?? 'service');
    return { name: 'problem', problem };
  };

  const step = stepNow();
  const toDo: NoteToDo =
    step?.name === 'check' ? 'check' : !note && !sending.unsent ? 'record' : null;
  return {
    isOpen,
    /** Null while there is no note at all. */
    step,
    /** What the caregiver still has to do for it. */
    toDo,
    open: () => {
      setIsOpen(true);
    },
    close: () => {
      setIsOpen(false);
      setIsAgain(false);
    },
    send: (uri: string) => {
      setIsAgain(false);
      sending.send(uri);
    },
    /** Sends the kept recording again, or asks the server to work on its own copy again. */
    retry: () => {
      if (sending.unsent) sending.send(sending.unsent);
      else if (note) retrying.mutate(note.id);
    },
    recordAgain: () => {
      sending.discard();
      setIsAgain(true);
    },
  };
}

export type VoiceNote = ReturnType<typeof useVoiceNote>;
