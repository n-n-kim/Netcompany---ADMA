import { useCallback } from 'react';
import { useSearchParams } from 'react-router';
import type { PlanQueueStatus } from '../types';

export type QueueFilter = 'ALL' | PlanQueueStatus;

/** Status filter and search of the approval queue, kept in the URL (?status=&q=). */
export function useQueueFilters() {
  const [params, setParams] = useSearchParams();
  const status = (params.get('status') as QueueFilter | null) ?? 'ALL';
  const search = params.get('q') ?? '';

  const update = useCallback(
    (key: 'status' | 'q', value: string) =>
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (!value || value === 'ALL') next.delete(key);
          else next.set(key, value);
          return next;
        },
        { replace: true },
      ),
    [setParams],
  );

  return {
    status,
    search,
    setStatus: (value: QueueFilter) => update('status', value),
    setSearch: (value: string) => update('q', value),
  };
}
