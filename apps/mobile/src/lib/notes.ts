import {
  skipToken,
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { ApiError, type ChangeNote, type ConfirmNote, type VisitNote } from '@carevisit/shared';
import { api } from './api';
import { deleteRecording, readRecording } from './read-recording';
import { isOffline, reloadVisit } from './visits';

const noteKey = (visitId: string) => ['note', visitId];
const unsentKey = (visitId: string) => ['unsent-note', visitId];
/** How often to ask while the server is writing. */
const ASK_AGAIN_MS = 1500;

export const isBeingWritten = (note: VisitNote | null | undefined): boolean =>
  note?.progress === 'waiting' || note?.progress === 'working';

/** The caregiver's newest note for a visit, followed until the server has finished it. */
export function useNote(visitId: string, enabled: boolean) {
  return useQuery({
    queryKey: noteKey(visitId),
    queryFn: ({ signal }) => api.visitNote(visitId, signal),
    enabled,
    refetchInterval: ({ state }) => (isBeingWritten(state.data) ? ASK_AGAIN_MS : false),
  });
}

export type SendProblem = 'offline' | 'too_many' | 'not_saved';

export function sendProblem(error: unknown): SendProblem {
  if (isOffline(error)) return 'offline';
  return error instanceof ApiError && error.status === 429 ? 'too_many' : 'not_saved';
}

/**
 * Sends a recording. It stays on the phone until the server has it, so it can be sent again,
 * also after leaving the page. The server makes one note of it, even if it arrives twice.
 */
export function useSendNote(visitId: string) {
  const client = useQueryClient();
  const mutationKey = ['send-note', visitId];
  // Only kept here, never loaded. Signing out clears it with everything else.
  const { data: unsent } = useQuery<string | null>({
    queryKey: unsentKey(visitId),
    queryFn: skipToken,
    gcTime: Infinity,
  });
  const keep = (uri: string | null) => {
    client.setQueryData<string | null>(unsentKey(visitId), uri);
  };
  const sending = useMutation({
    mutationKey,
    // Without a connection, fail now instead of waiting quietly for one.
    networkMode: 'always',
    mutationFn: async (uri: string) => api.sendNote(visitId, await readRecording(uri)),
    onSuccess: async (note, uri) => {
      // An older answer on its way must not hide this note.
      await client.cancelQueries({ queryKey: noteKey(visitId) });
      client.setQueryData(noteKey(visitId), note);
      keep(null);
      deleteRecording(uri);
    },
  });

  return {
    isSending: useIsMutating({ mutationKey }) > 0,
    /** The recording the server does not have yet. */
    unsent: unsent ?? null,
    error: sending.error,
    send: (uri: string) => {
      keep(uri);
      sending.mutate(uri);
    },
    discard: () => {
      if (unsent) deleteRecording(unsent);
      keep(null);
    },
  };
}

/** Asks the server to work on a failed note again. */
export function useRetryNote(visitId: string) {
  const client = useQueryClient();
  return useMutation({
    networkMode: 'always',
    mutationFn: (noteId: string) => api.retryNote(noteId),
    onSuccess: (note) => {
      client.setQueryData(noteKey(visitId), note);
    },
  });
}

/** Changes a draft. New words in the caregiver's language are then written again in English. */
export function useChangeNote(visitId: string) {
  const client = useQueryClient();
  return useMutation({
    networkMode: 'always',
    mutationFn: ({ noteId, change }: { noteId: string; change: ChangeNote }) =>
      api.changeNote(noteId, change),
    onSuccess: (note) => {
      client.setQueryData(noteKey(visitId), note);
    },
    onError: (error) => {
      loadIfChanged(client, visitId, error);
    },
  });
}

/** Saves the note for the office. */
export function useConfirmNote(visitId: string) {
  const client = useQueryClient();
  return useMutation({
    networkMode: 'always',
    mutationFn: ({ noteId, input }: { noteId: string; input: ConfirmNote }) =>
      api.confirmNote(noteId, input),
    onSuccess: (note) => {
      client.setQueryData(noteKey(visitId), note);
      reloadVisit(client, visitId);
    },
    onError: (error) => {
      loadIfChanged(client, visitId, error);
    },
  });
}

/** The server has another version, for example because its last answer was lost on the way. */
function loadIfChanged(client: QueryClient, visitId: string, error: unknown): void {
  if (error instanceof ApiError && error.status === 409) {
    void client.invalidateQueries({ queryKey: noteKey(visitId) });
  }
}
