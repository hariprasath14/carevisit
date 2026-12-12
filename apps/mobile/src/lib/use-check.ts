import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import {
  reasonNeeded,
  type CheckInput,
  type LatLng,
  type ReasonCode,
  type ReasonNeeded,
  type VisitDetail,
} from '@carevisit/shared';
import { api } from './api';
import { LocationError, readPosition, type LocationProblem } from './location';
import { isOffline, reloadVisit, saveVisit } from './visits';

export type CheckType = 'check_in' | 'check_out';
export type CheckProblem = LocationProblem | 'offline' | 'not_saved';

export interface Reason {
  reasonCode: ReasonCode;
  reasonComment: string;
}

/** What the panel shows. */
export type CheckStep =
  | { name: 'unticked'; count: number }
  | { name: 'finding' }
  | { name: 'sending'; here: LatLng }
  | { name: 'reason'; needed: ReasonNeeded; here: LatLng }
  | { name: 'saved'; here: LatLng; at: string; insideFence: boolean; reasonSent: boolean }
  | { name: 'problem'; problem: CheckProblem };

/** How long "Checked in" or "Checked out" stays before the panel closes. */
const SAVED_MS = 2000;
/** A reason is sent with the position it was asked about, unless that is older than this. */
const KEEP_POSITION_MS = 5 * 60_000;

const isRecent = (reading: CheckInput) =>
  Date.now() - new Date(reading.deviceTime).getTime() < KEEP_POSITION_MS;

function problemFrom(error: unknown): CheckProblem {
  if (error instanceof LocationError) return error.problem;
  return isOffline(error) ? 'offline' : 'not_saved';
}

/** One check-in or check-out, from the tap on the button to the saved visit. */
export function useCheck(visitId: string) {
  const client = useQueryClient();
  const [type, setType] = useState<CheckType>('check_in');
  /** Null means the panel is closed. */
  const [step, setStep] = useState<CheckStep | null>(null);
  // Closing the panel, or starting again, makes an earlier run out of date.
  const run = useRef(0);
  /** A saved visit the page does not show yet, because the panel still covers it. */
  const saved = useRef<VisitDetail | null>(null);
  /** Kept, so trying again after a lost connection does not ask for the reason twice. */
  const lastReason = useRef<Reason | undefined>(undefined);
  /** The position the server asked a reason for. */
  const askedAbout = useRef<CheckInput | null>(null);

  const close = () => {
    run.current += 1;
    setStep(null);
    if (saved.current) saveVisit(client, saved.current);
    saved.current = null;
  };

  const send = async (kind: CheckType, reason?: Reason) => {
    run.current += 1;
    const mine = run.current;
    const outdated = () => run.current !== mine;
    lastReason.current = reason;
    setType(kind);
    const kept = reason && askedAbout.current;
    const known = kept && isRecent(kept) ? kept : null;
    if (!known) setStep({ name: 'finding' });
    try {
      const reading = known ?? (await readPosition());
      if (outdated()) return;
      askedAbout.current = reading;
      setStep({ name: 'sending', here: reading });
      const check = kind === 'check_in' ? api.checkIn : api.checkOut;
      const { event, visit } = await check(visitId, { ...reading, ...reason });
      if (outdated()) {
        saveVisit(client, visit);
        return;
      }
      saved.current = visit;
      setStep({
        name: 'saved',
        here: reading,
        at: event.serverTime,
        insideFence: event.insideFence,
        reasonSent: reason !== undefined,
      });
      await new Promise((resolve) => setTimeout(resolve, SAVED_MS));
      if (!outdated()) close();
    } catch (error) {
      if (outdated()) return;
      const needed = reasonNeeded(error);
      if (needed && askedAbout.current) {
        setStep({ name: 'reason', needed, here: askedAbout.current });
        return;
      }
      setStep({ name: 'problem', problem: problemFrom(error) });
      // The visit may have changed since it was loaded.
      reloadVisit(client, visitId);
    }
  };

  return {
    type,
    step,
    close,
    checkIn: () => void send('check_in'),
    /** Asks first when tasks are left, because they cannot be ticked after check-out. */
    checkOut: (unticked: number) => {
      if (unticked === 0) {
        void send('check_out');
        return;
      }
      lastReason.current = undefined;
      setType('check_out');
      setStep({ name: 'unticked', count: unticked });
    },
    sendReason: (reason: Reason) => void send(type, reason),
    retry: () => void send(type, lastReason.current),
  };
}
