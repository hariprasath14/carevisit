import { useSyncExternalStore } from 'react';
import { sessionSchema, type Session } from '@carevisit/shared';

const KEY = 'carevisit.session';

function read(): Session | null {
  try {
    const saved = localStorage.getItem(KEY);
    if (!saved) return null;
    const session = sessionSchema.parse(JSON.parse(saved));
    return session.user.role === 'coordinator' ? session : null;
  } catch {
    // The saved value is damaged, from an older version, or storage is turned off.
    return null;
  }
}

let current = read();
const listeners = new Set<() => void>();

function set(next: Session | null): void {
  current = next;
  for (const listener of listeners) listener();
}

export const getSession = (): Session | null => current;

/** Runs `listener` whenever someone signs in or out. Returns a function that stops it. */
export function onSessionChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function saveSession(session: Session): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(session));
  } catch {
    // Without storage the person stays signed in until they close the page.
  }
  set(session);
}

export function signOut(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing was saved.
  }
  set(null);
}

// Signing in or out in one browser tab does the same in the others.
window.addEventListener('storage', (event) => {
  if (event.key === KEY || event.key === null) set(read());
});

export const useSession = (): Session | null => useSyncExternalStore(onSessionChange, getSession);
