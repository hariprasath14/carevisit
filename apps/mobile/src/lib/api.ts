import Constants from 'expo-constants';
import { healthSchema, type Health } from '@carevisit/shared';

/** On a real phone "localhost" is the phone itself, so use the computer running Expo. */
function findApiUrl(): string {
  if (process.env.EXPO_PUBLIC_API_URL) return process.env.EXPO_PUBLIC_API_URL;
  const host = Constants.expoConfig?.hostUri?.split(':')[0] ?? 'localhost';
  return `http://${host}:4000`;
}

export const apiUrl = findApiUrl();

/** Reads the API health. A 503 still has a body, so it is not treated as a failure. */
export async function getHealth(signal: AbortSignal): Promise<Health> {
  const res = await fetch(`${apiUrl}/health`, { signal });
  return healthSchema.parse(await res.json());
}
