import type { z } from 'zod';
import {
  currentUserSchema,
  sessionSchema,
  signInOptionsSchema,
  type CurrentUser,
  type LoginInput,
  type Session,
  type SignInOptions,
  type UpdateMe,
} from './session';
import { visitListSchema, type VisitList } from './visits';

/** A request the API refused, or one that never reached it. */
export class ApiError extends Error {
  /** The HTTP status, or null when the API could not be reached. */
  readonly status: number | null;

  constructor(status: number | null, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export type SignInProblem = 'wrong' | 'wait' | 'offline' | 'other';

/** Sorts a failed sign-in, so each app can explain it in its own words. */
export function signInProblem(error: unknown): SignInProblem {
  if (!(error instanceof ApiError)) return 'other';
  if (error.status === null) return 'offline';
  if (error.status === 401 || error.status === 400) return 'wrong';
  return error.status === 429 ? 'wait' : 'other';
}

interface ApiClientOptions {
  baseUrl: string;
  getToken: () => string | null;
  /** Called with the refused token when the API no longer accepts it. */
  onSignedOut: (token: string) => void;
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH';
  body?: unknown;
  signal?: AbortSignal;
}

export interface ApiClient {
  signInOptions: (signal?: AbortSignal) => Promise<SignInOptions>;
  login: (body: LoginInput) => Promise<Session>;
  /** Opens the made-up agency's dashboard without a password. */
  demoLogin: () => Promise<Session>;
  me: () => Promise<CurrentUser>;
  updateMe: (body: UpdateMe) => Promise<CurrentUser>;
  /** The signed-in caregiver's own visits today. */
  caregiverVisits: (signal?: AbortSignal) => Promise<VisitList>;
  /** The whole agency's visits today. Office only. */
  board: (signal?: AbortSignal) => Promise<VisitList>;
}

/** The one place both apps talk to the API. Every answer is checked before it is used. */
export function createApiClient({ baseUrl, getToken, onSignedOut }: ApiClientOptions): ApiClient {
  async function request<T>(
    path: string,
    schema: z.ZodType<T>,
    { method = 'GET', body, signal }: RequestOptions = {},
  ): Promise<T> {
    const token = getToken();
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body !== undefined) headers['Content-Type'] = 'application/json';

    let res: Response;
    try {
      res = await fetch(`${baseUrl}${path}`, {
        method,
        headers,
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        ...(signal ? { signal } : {}),
      });
    } catch (error) {
      if (signal?.aborted) throw error;
      throw new ApiError(null, 'The API could not be reached');
    }
    if (!res.ok) {
      if (res.status === 401 && token) onSignedOut(token);
      throw new ApiError(res.status, `The API answered ${res.status}`);
    }
    return schema.parse(await res.json());
  }

  return {
    signInOptions: (signal) =>
      request('/auth/options', signInOptionsSchema, signal ? { signal } : {}),
    login: (body) => request('/auth/login', sessionSchema, { method: 'POST', body }),
    demoLogin: () => request('/auth/demo', sessionSchema, { method: 'POST' }),
    me: () => request('/me', currentUserSchema),
    updateMe: (body) => request('/me', currentUserSchema, { method: 'PATCH', body }),
    caregiverVisits: (signal) =>
      request('/caregiver/visits', visitListSchema, signal ? { signal } : {}),
    board: (signal) => request('/board', visitListSchema, signal ? { signal } : {}),
  };
}
