import { useQuery } from '@tanstack/react-query';
import { api } from './api';
import { REFRESH_MS } from './board';

export const reviewKey = ['review'];

/** The problems and concerns the office still has to look at. The menu and the review page share it. */
export const useReviewQueue = () =>
  useQuery({
    queryKey: reviewKey,
    queryFn: ({ signal }) => api.reviewQueue(signal),
    refetchInterval: REFRESH_MS,
  });
