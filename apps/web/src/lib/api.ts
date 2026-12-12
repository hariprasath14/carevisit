import { healthSchema, type Health } from '@carevisit/shared';

const apiUrl: string = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';

/** Reads the API health. A 503 still has a body, so it is not treated as a failure. */
export async function getHealth(signal: AbortSignal): Promise<Health> {
  const res = await fetch(`${apiUrl}/health`, { signal });
  return healthSchema.parse(await res.json());
}
