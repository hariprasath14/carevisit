import Constants from 'expo-constants';
import { createApiClient } from '@carevisit/shared';
import { getSession, signOut } from './session';

/** On a real phone "localhost" is the phone itself, so use the computer running Expo. */
function findApiUrl(): string {
  if (process.env.EXPO_PUBLIC_API_URL) return process.env.EXPO_PUBLIC_API_URL;
  const host = Constants.expoConfig?.hostUri?.split(':')[0] ?? 'localhost';
  return `http://${host}:4000`;
}

export const api = createApiClient({
  baseUrl: findApiUrl(),
  getToken: () => getSession()?.token ?? null,
  onSignedOut: (token) => {
    // Ignore a late answer that belongs to an earlier sign-in.
    if (getSession()?.token === token) void signOut();
  },
});
