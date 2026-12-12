import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
  type QueryKey,
} from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef } from 'react';
import {
  ApiError,
  type VisitDetail,
  type VisitList,
  type VisitStatus,
  type VisitSummary,
} from '@carevisit/shared';
import { api } from './api';

const listKey = (date: string | undefined): QueryKey => ['visits', date ?? 'today'];
const visitKey = (id: string): QueryKey => ['visit', id];

/** The caregiver's visits on one day. Leave the date out for today. */
export function useVisits(date?: string) {
  const query = useQuery({
    queryKey: listKey(date),
    queryFn: ({ signal }) => api.caregiverVisits({ ...(date ? { date } : {}), signal }),
  });
  useRefreshOnReturn(query.refetch);
  return query;
}

export function useVisit(id: string) {
  const query = useQuery({
    queryKey: visitKey(id),
    queryFn: ({ signal }) => api.visit(id, signal),
  });
  useRefreshOnReturn(query.refetch);
  return query;
}

/** Loads again when the person comes back to a screen that stayed open behind another. */
function useRefreshOnReturn(refetch: () => unknown): void {
  const first = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (first.current) first.current = false;
      else void refetch();
    }, [refetch]),
  );
}

/** What a list already knows about a visit, so its page can open at once. */
export function useKnownVisit(id: string): VisitSummary | undefined {
  const client = useQueryClient();
  for (const [, list] of client.getQueriesData<VisitList>({ queryKey: ['visits'] })) {
    const visit = list?.visits.find((one) => one.id === id);
    if (visit) return visit;
  }
  return undefined;
}

/** Shows a visit the API just sent back, and loads the lists it is in again. */
export function saveVisit(client: QueryClient, visit: VisitDetail): void {
  client.setQueryData<VisitDetail>(visitKey(visit.id), visit);
  void client.invalidateQueries({ queryKey: ['visits'] });
}

export function reloadVisit(client: QueryClient, id: string): void {
  void client.invalidateQueries({ queryKey: visitKey(id) });
}

function showTask(client: QueryClient, visitId: string, taskId: string, done: boolean): void {
  client.setQueryData<VisitDetail>(
    visitKey(visitId),
    (visit) =>
      visit && {
        ...visit,
        tasks: visit.tasks.map((task) => (task.id === taskId ? { ...task, done } : task)),
      },
  );
}

/** Ticks a task at once, saves it, and takes the tick back if it could not be saved. */
export function useSetTask(visitId: string) {
  const client = useQueryClient();
  const key = ['set-task', visitId];
  return useMutation({
    mutationKey: key,
    // Quick taps are saved one after the other, in order.
    scope: { id: `set-task-${visitId}` },
    // Without a connection, fail now instead of waiting quietly for one.
    networkMode: 'always',
    mutationFn: ({ taskId, done }: { taskId: string; done: boolean }) =>
      api.setTask(visitId, taskId, done),
    onMutate: async ({ taskId, done }) => {
      // An older answer on its way must not undo this tick.
      await client.cancelQueries({ queryKey: visitKey(visitId) });
      showTask(client, visitId, taskId, done);
    },
    onError: (_error, { taskId, done }) => {
      showTask(client, visitId, taskId, !done);
    },
    onSettled: () => {
      if (client.isMutating({ mutationKey: key }) === 1) {
        void client.invalidateQueries({ queryKey: visitKey(visitId) });
      }
    },
  });
}

export const firstName = (name: string): string => name.split(' ')[0] ?? name;

export const isOffline = (error: unknown): boolean =>
  error instanceof ApiError && error.status === null;

/** For the caregiver a checked-out visit is finished, even while the office reviews it. */
export const isFinished = (status: VisitStatus): boolean =>
  status === 'done' || status === 'exception';
