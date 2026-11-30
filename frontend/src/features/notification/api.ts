import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { http } from '@/lib/axios';
import { useAuthStore } from '@/stores/useAuthStore';
import type { Pagination } from '@/types/planning';

export type NotificationType = 'SUBMITTED' | 'REVIEWED' | 'COMMENT' | 'EXPENSE_SUBMITTED';

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  body: string | null;
  /** page to open */
  link: string;
  actorId: string | null;
  readAt: string | null;
  createdAt: string;
}

// per account: switching user never shows the previous one's notifications
const keys = {
  all: (userId: string | undefined) => ['notifications', userId] as const,
};

const POLL_MS = 30_000;

export function useNotifications(limit = 20) {
  const userId = useAuthStore((s) => s.user?.id);
  return useQuery({
    queryKey: [...keys.all(userId), 'list', limit],
    queryFn: () =>
      http.get('/notifications', { params: { page: 1, limit } }).then((r) => ({
        rows: r.data.data.notifications as AppNotification[],
        pagination: r.data.data.pagination as Pagination,
      })),
    enabled: Boolean(userId),
    refetchInterval: POLL_MS,
  });
}

export function useUnreadCount() {
  const userId = useAuthStore((s) => s.user?.id);
  return useQuery({
    queryKey: [...keys.all(userId), 'unread'],
    queryFn: () =>
      http
        .get('/notifications', { params: { unread: true, page: 1, limit: 1 } })
        .then((r) => (r.data.data.pagination as Pagination).total),
    enabled: Boolean(userId),
    refetchInterval: POLL_MS,
  });
}

function useRefresh() {
  const qc = useQueryClient();
  const userId = useAuthStore((s) => s.user?.id);
  return () => qc.invalidateQueries({ queryKey: keys.all(userId) });
}

export function useMarkRead() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (id: string) => http.patch(`/notifications/${id}`, { read: true }),
    onSuccess: refresh,
  });
}

export function useMarkAllRead() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: () => http.post('/notifications/read-all'),
    onSuccess: refresh,
  });
}
