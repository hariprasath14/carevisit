import { useSyncExternalStore } from 'react';

const SHOWN_MS = 6000;

interface Message {
  text: string;
  /** The visit it is about, so the page can point at it. */
  visitId: string | null;
}

let current: Message | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function set(next: Message | null): void {
  current = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Shows a short message at the bottom of the page for a few seconds. */
export function say(text: string, visitId: string | null = null): void {
  clearTimeout(timer);
  set({ text, visitId });
  timer = setTimeout(() => {
    set(null);
  }, SHOWN_MS);
}

export const useMessage = (): Message | null => useSyncExternalStore(subscribe, () => current);
