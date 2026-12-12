import { getLocales } from 'expo-localization';
import { useSyncExternalStore } from 'react';
import {
  appLanguageSchema,
  sessionSchema,
  type AppLanguage,
  type Session,
} from '@carevisit/shared';
import { readItem, removeItem, writeItem } from './storage';

const KEY = 'carevisit.session';

interface State {
  /** False until the saved sign-in has been read from the phone. */
  ready: boolean;
  session: Session | null;
  /** Used on the sign-in page. After that, the account decides. */
  guestLanguage: AppLanguage;
  /** True when the person picked a language on the sign-in page. */
  guestChose: boolean;
}

/** Starts in the phone's own language when the app has it. */
function phoneLanguage(): AppLanguage {
  for (const { languageCode } of getLocales()) {
    const language = appLanguageSchema.safeParse(languageCode);
    if (language.success) return language.data;
  }
  return 'en';
}

let state: State = {
  ready: false,
  session: null,
  guestLanguage: phoneLanguage(),
  guestChose: false,
};
const listeners = new Set<() => void>();

function update(changes: Partial<State>): void {
  state = { ...state, ...changes };
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Runs `listener` when someone signs in or out, before any screen changes. */
export function onAccountChange(listener: () => void): () => void {
  let token = state.session?.token;
  return subscribe(() => {
    const next = state.session?.token;
    if (next === token) return;
    token = next;
    listener();
  });
}

const getState = (): State => state;
export const getSession = (): Session | null => state.session;
export const useSessionState = (): State => useSyncExternalStore(subscribe, getState, getState);

export const languageOf = ({ session, guestLanguage }: State): AppLanguage =>
  session?.user.appLanguage ?? guestLanguage;

/** Reads the saved sign-in when the app opens. */
export async function loadSession(): Promise<void> {
  let session: Session | null = null;
  try {
    const saved = await readItem(KEY);
    if (saved) session = sessionSchema.parse(JSON.parse(saved));
  } catch {
    // The saved value is damaged or from an older version, so ask the person to sign in again.
  }
  update({ session: session?.user.role === 'caregiver' ? session : null, ready: true });
}

export async function saveSession(session: Session): Promise<void> {
  update({ session, guestChose: false });
  try {
    await writeItem(KEY, JSON.stringify(session));
  } catch {
    // The person stays signed in until they close the app.
  }
}

/** Keeps the sign-in page in the language the person was just using. */
export async function signOut(): Promise<void> {
  update({ session: null, guestLanguage: languageOf(state), guestChose: false });
  try {
    await removeItem(KEY);
  } catch {
    // The token stops working by itself after 12 hours.
  }
}

export function chooseGuestLanguage(guestLanguage: AppLanguage): void {
  update({ guestLanguage, guestChose: true });
}

export const chosenGuestLanguage = (): AppLanguage | null =>
  state.guestChose ? state.guestLanguage : null;
