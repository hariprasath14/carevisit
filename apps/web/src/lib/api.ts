import { createApiClient } from '@carevisit/shared';
import { getSession, signOut } from './session';

export const api = createApiClient({
  baseUrl: import.meta.env.VITE_API_URL ?? 'http://localhost:4000',
  getToken: () => getSession()?.token ?? null,
  onSignedOut: (token) => {
    // Ignore a late answer that belongs to an earlier sign-in.
    if (getSession()?.token === token) signOut();
  },
});
