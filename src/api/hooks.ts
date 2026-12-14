import { keepPreviousData, useQueries, useQuery } from '@tanstack/react-query';
import { ApiError } from './client';
import { requestsApi } from './endpoints';
import type { ServiceRequestStatus } from './types';
import { STATUS_ORDER } from '../lib/format';

export const PAGE_SIZE = 15;

// A 4xx will not fix itself on retry; only retry network / server failures, once.
const retry = (count: number, error: unknown) => !(error instanceof ApiError && error.status >= 400 && error.status < 500) && count < 1;

export function useRequests(status: ServiceRequestStatus, page: number, size = PAGE_SIZE) {
  return useQuery({
    queryKey: ['requests', status, page, size],
    queryFn: () => requestsApi.list(status, page, size),
    placeholderData: keepPreviousData,
    retry,
  });
}

export function useRequest(id: number) {
  return useQuery({
    queryKey: ['request', id],
    queryFn: () => requestsApi.get(id),
    enabled: Number.isInteger(id),
    retry,
  });
}

/** There is no statistics endpoint, so ask for one row per status and read the total from each page. */
export function useStatusCounts() {
  const results = useQueries({
    queries: STATUS_ORDER.map(status => ({
      queryKey: ['requests', status, 'count'],
      queryFn: async () => (await requestsApi.list(status, 0, 1)).totalElements,
      retry,
    })),
  });
  const counts = {} as Record<ServiceRequestStatus, number | undefined>;
  STATUS_ORDER.forEach((status, i) => { counts[status] = results[i]?.data; });
  return { counts, isLoading: results.some(r => r.isLoading), isError: results.some(r => r.isError) };
}
