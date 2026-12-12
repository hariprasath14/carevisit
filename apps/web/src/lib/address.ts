import { useSearchParams } from 'react-router';

/** Choices kept in the page address, so a reload or a link shows the same thing. */
export function useAddress() {
  const [params, setParams] = useSearchParams();
  return {
    params,
    /** Sets some choices at once. An empty one is taken out. */
    change: (values: Record<string, string>, { isNewStep = false } = {}) => {
      setParams(
        (old) => {
          for (const [key, value] of Object.entries(values)) {
            if (value) old.set(key, value);
            else old.delete(key);
          }
          return old;
        },
        // With a new step, the browser's back button returns to what was shown before.
        { replace: !isNewStep },
      );
    },
  };
}

/** What stays the same when going between Visits and Reports. */
const KEPT = ['show', 'on', 'client', 'caregiver'];

/** Visits and Reports share their days and filters. This makes the address of one from the other. */
export function keepChoices(
  path: '/visits' | '/reports',
  params: URLSearchParams,
  extra: Record<string, string> = {},
): string {
  const search = new URLSearchParams();
  for (const key of KEPT) {
    const value = params.get(key);
    if (value) search.set(key, value);
  }
  for (const [key, value] of Object.entries(extra)) search.set(key, value);
  const text = search.toString();
  return text ? `${path}?${text}` : path;
}
