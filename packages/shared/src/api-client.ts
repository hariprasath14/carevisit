import type { z } from 'zod';
import {
  checkResultSchema,
  reasonNeededSchema,
  type CheckInput,
  type CheckResult,
  type ReasonNeeded,
} from './checks';
import {
  visitNoteResponseSchema,
  type ChangeNote,
  type ConfirmNote,
  type Recording,
  type SeeConcerns,
  type VisitNote,
} from './notes';
import {
  caregiverStorySchema,
  clientStorySchema,
  hoursReportSchema,
  overviewSchema,
  peopleSchema,
  visitRecordsSchema,
  visitsBetweenSchema,
  type CaregiverStory,
  type ClientStory,
  type FileFormat,
  type HoursReport,
  type Overview,
  type People,
  type Period,
  type ReportFilter,
  type VisitRecords,
  type VisitsBetween,
} from './reports';
import {
  reviewQueueSchema,
  visitHistorySchema,
  type ApproveVisit,
  type ReviewQueue,
  type VisitHistory,
} from './review';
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
import {
  boardSchema,
  visitDetailSchema,
  visitListSchema,
  visitTaskSchema,
  type Board,
  type VisitDetail,
  type VisitList,
  type VisitTask,
} from './visits';

/** A request the API refused, or one that never reached it. */
export class ApiError extends Error {
  /** The HTTP status, or null when the API could not be reached. */
  readonly status: number | null;
  /** The rest of the API's answer. Check it with a schema before using it. */
  readonly details: unknown;

  constructor(status: number | null, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

/** What the caregiver must explain before this check can be saved, if that is the problem. */
export function reasonNeeded(error: unknown): ReasonNeeded | null {
  if (!(error instanceof ApiError) || error.status !== 422) return null;
  return reasonNeededSchema.safeParse(error.details).data ?? null;
}

/** Tries a failed load twice more, unless the API has already said no. */
export function shouldRetry(failures: number, error: Error): boolean {
  const refused = error instanceof ApiError && error.status !== null && error.status < 500;
  return !refused && failures < 2;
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
  /** A file to send instead of a JSON body. */
  file?: Recording;
  signal?: AbortSignal;
}

export interface ApiClient {
  /** Where to load a person's picture from. */
  photoUrl: (photo: string) => string;
  signInOptions: (signal?: AbortSignal) => Promise<SignInOptions>;
  login: (body: LoginInput) => Promise<Session>;
  /** Opens the made-up agency's dashboard without a password. */
  demoLogin: () => Promise<Session>;
  me: () => Promise<CurrentUser>;
  updateMe: (body: UpdateMe) => Promise<CurrentUser>;
  /** The signed-in caregiver's own visits on one day. Leave the date out for today. */
  caregiverVisits: (options?: { date?: string; signal?: AbortSignal }) => Promise<VisitList>;
  visit: (id: string, signal?: AbortSignal) => Promise<VisitDetail>;
  /** Ticks or unticks a task. Works only while the caregiver is at the visit. */
  setTask: (visitId: string, taskId: string, done: boolean) => Promise<VisitTask>;
  /** Both throw an ApiError that `reasonNeeded` can read when the caregiver must say why. */
  checkIn: (visitId: string, body: CheckInput) => Promise<CheckResult>;
  checkOut: (visitId: string, body: CheckInput) => Promise<CheckResult>;
  /** The caregiver's own newest note for a visit. Null when there is none. */
  visitNote: (visitId: string, signal?: AbortSignal) => Promise<VisitNote | null>;
  /** Sends a recording. Works only while the caregiver is at the visit. */
  sendNote: (visitId: string, recording: Recording) => Promise<VisitNote | null>;
  /** Works on a failed note again, from the recording the server kept. */
  retryNote: (noteId: string) => Promise<VisitNote | null>;
  /** Both answer 409 when the note was changed or saved since it was loaded. */
  changeNote: (noteId: string, body: ChangeNote) => Promise<VisitNote | null>;
  /** Saves the note for the office. After that it cannot be changed. */
  confirmNote: (noteId: string, body: ConfirmNote) => Promise<VisitNote | null>;
  /** The recording of a confirmed note. Office only. */
  noteRecording: (noteId: string, signal?: AbortSignal) => Promise<Blob>;
  /** The whole agency's visits on one day. Office only. Leave the date out for today. */
  board: (options?: { date?: string; signal?: AbortSignal }) => Promise<Board>;
  /** Visits with a problem or a new concern, on any day. Office only, like the three below. */
  reviewQueue: (signal?: AbortSignal) => Promise<ReviewQueue>;
  approveVisit: (visitId: string, body: ApproveVisit) => Promise<VisitDetail>;
  /** Marks a note's concerns as seen. Answers 409 when somebody already did. */
  seeConcerns: (noteId: string, body: SeeConcerns) => Promise<VisitDetail>;
  visitHistory: (visitId: string, signal?: AbortSignal) => Promise<VisitHistory>;
  /** Every visit between two days, both included. Office only, like all below. */
  visitsBetween: (period: Period, signal?: AbortSignal) => Promise<VisitsBetween>;
  /** Finished visits without an open problem. */
  records: (filter: ReportFilter, signal?: AbortSignal) => Promise<VisitRecords>;
  recordsFile: (filter: ReportFilter, format: FileFormat) => Promise<Blob>;
  overview: (filter: ReportFilter, signal?: AbortSignal) => Promise<Overview>;
  hours: (filter: ReportFilter, signal?: AbortSignal) => Promise<HoursReport>;
  hoursFile: (filter: ReportFilter) => Promise<Blob>;
  people: (signal?: AbortSignal) => Promise<People>;
  /** One client or caregiver: the week that holds this day, and the last four weeks. */
  client: (id: string, week: string, signal?: AbortSignal) => Promise<ClientStory>;
  caregiver: (id: string, week: string, signal?: AbortSignal) => Promise<CaregiverStory>;
}

const reportQuery = ({ from, to, clientId, caregiverId }: ReportFilter): string =>
  [
    `from=${from}`,
    `to=${to}`,
    ...(clientId ? [`clientId=${clientId}`] : []),
    ...(caregiverId ? [`caregiverId=${caregiverId}`] : []),
  ].join('&');

/** The one place both apps talk to the API. Every answer is checked before it is used. */
export function createApiClient({ baseUrl, getToken, onSignedOut }: ApiClientOptions): ApiClient {
  async function send(
    path: string,
    { method = 'GET', body, file, signal }: RequestOptions = {},
  ): Promise<Response> {
    const token = getToken();
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (file) headers['Content-Type'] = file.type;
    const content = file ? file.bytes : body === undefined ? undefined : JSON.stringify(body);

    let res: Response;
    try {
      res = await fetch(`${baseUrl}${path}`, {
        method,
        headers,
        ...(content === undefined ? {} : { body: content }),
        ...(signal ? { signal } : {}),
      });
    } catch (error) {
      if (signal?.aborted) throw error;
      throw new ApiError(null, 'The API could not be reached');
    }
    if (!res.ok) {
      if (res.status === 401 && token) onSignedOut(token);
      const details: unknown = await res.json().catch(() => undefined);
      throw new ApiError(res.status, `The API answered ${res.status}`, details);
    }
    return res;
  }

  async function request<T>(
    path: string,
    schema: z.ZodType<T>,
    options?: RequestOptions,
  ): Promise<T> {
    return schema.parse(await (await send(path, options)).json());
  }

  return {
    photoUrl: (photo) => `${baseUrl}/photos${photo}`,
    signInOptions: (signal) =>
      request('/auth/options', signInOptionsSchema, signal ? { signal } : {}),
    login: (body) => request('/auth/login', sessionSchema, { method: 'POST', body }),
    demoLogin: () => request('/auth/demo', sessionSchema, { method: 'POST' }),
    me: () => request('/me', currentUserSchema),
    updateMe: (body) => request('/me', currentUserSchema, { method: 'PATCH', body }),
    caregiverVisits: ({ date, signal } = {}) =>
      request(
        `/caregiver/visits${date ? `?date=${date}` : ''}`,
        visitListSchema,
        signal ? { signal } : {},
      ),
    visit: (id, signal) => request(`/visits/${id}`, visitDetailSchema, signal ? { signal } : {}),
    setTask: (visitId, taskId, done) =>
      request(`/visits/${visitId}/tasks/${taskId}`, visitTaskSchema, {
        method: 'PATCH',
        body: { done },
      }),
    checkIn: (visitId, body) =>
      request(`/visits/${visitId}/check-in`, checkResultSchema, { method: 'POST', body }),
    checkOut: (visitId, body) =>
      request(`/visits/${visitId}/check-out`, checkResultSchema, { method: 'POST', body }),
    visitNote: async (visitId, signal) =>
      (await request(`/visits/${visitId}/note`, visitNoteResponseSchema, signal ? { signal } : {}))
        .note,
    sendNote: async (visitId, file) =>
      (
        await request(`/visits/${visitId}/notes`, visitNoteResponseSchema, {
          method: 'POST',
          file,
        })
      ).note,
    retryNote: async (noteId) =>
      (await request(`/notes/${noteId}/retry`, visitNoteResponseSchema, { method: 'POST' })).note,
    changeNote: async (noteId, body) =>
      (await request(`/notes/${noteId}`, visitNoteResponseSchema, { method: 'PATCH', body })).note,
    confirmNote: async (noteId, body) =>
      (
        await request(`/notes/${noteId}/confirm`, visitNoteResponseSchema, {
          method: 'POST',
          body,
        })
      ).note,
    noteRecording: async (noteId, signal) =>
      (await send(`/notes/${noteId}/audio`, signal ? { signal } : {})).blob(),
    board: ({ date, signal } = {}) =>
      request(`/board${date ? `?date=${date}` : ''}`, boardSchema, signal ? { signal } : {}),
    reviewQueue: (signal) => request('/review', reviewQueueSchema, signal ? { signal } : {}),
    approveVisit: (visitId, body) =>
      request(`/visits/${visitId}/approve`, visitDetailSchema, { method: 'POST', body }),
    seeConcerns: (noteId, body) =>
      request(`/notes/${noteId}/seen`, visitDetailSchema, { method: 'POST', body }),
    visitHistory: (visitId, signal) =>
      request(`/visits/${visitId}/audit`, visitHistorySchema, signal ? { signal } : {}),
    visitsBetween: ({ from, to }, signal) =>
      request(`/visits?from=${from}&to=${to}`, visitsBetweenSchema, signal ? { signal } : {}),
    records: (filter, signal) =>
      request(`/records?${reportQuery(filter)}`, visitRecordsSchema, signal ? { signal } : {}),
    recordsFile: async (filter, format) =>
      (await send(`/exports/evv?${reportQuery(filter)}&format=${format}`)).blob(),
    overview: (filter, signal) =>
      request(`/overview?${reportQuery(filter)}`, overviewSchema, signal ? { signal } : {}),
    hours: (filter, signal) =>
      request(`/hours?${reportQuery(filter)}`, hoursReportSchema, signal ? { signal } : {}),
    hoursFile: async (filter) => (await send(`/exports/hours?${reportQuery(filter)}`)).blob(),
    people: (signal) => request('/people', peopleSchema, signal ? { signal } : {}),
    client: (id, week, signal) =>
      request(`/clients/${id}?week=${week}`, clientStorySchema, signal ? { signal } : {}),
    caregiver: (id, week, signal) =>
      request(`/caregivers/${id}?week=${week}`, caregiverStorySchema, signal ? { signal } : {}),
  };
}
