import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { http } from '@/lib/axios';
import { operationKeys } from './api';

// ─── types (mirror backend/src/modules/session-workspace) ────────────────────

export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'DONE';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH';
export type CancellationStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface Milestone {
  id: string;
  occurrenceId: string;
  title: string;
  deadlineTime: string | null;
  location: string | null;
  sortOrder: number;
  createdBy: string | null;
}

export interface Task {
  id: string;
  milestoneId: string;
  occurrenceId: string;
  title: string;
  description: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  assigneeIds: string[];
  sortOrder: number;
  createdBy: string | null;
}

export interface Thread {
  id: string;
  occurrenceId: string;
  title: string;
  body: string | null;
  createdBy: string | null;
  commentCount: number;
  lastActivityAt: string;
  createdAt: string;
}

export interface ThreadComment {
  id: string;
  threadId: string;
  /** top comment of the conversation (null = it is a top comment) */
  parentId: string | null;
  /** the comment answered */
  replyToId: string | null;
  authorId: string | null;
  body: string;
  createdAt: string;
}

export interface CancellationRequest {
  id: string;
  occurrenceId: string;
  reason: string;
  status: CancellationStatus;
  requestedBy: string | null;
  decidedBy: string | null;
  decidedAt: string | null;
  decisionNote: string | null;
  createdAt: string;
}

export interface AgendaItem {
  id: string;
  eventId: string;
  sortOrder: number;
  startTime: string | null;
  endTime: string | null;
  title: string;
  description: string | null;
}

// ─── keys ────────────────────────────────────────────────────────────────────

export const workspaceKeys = {
  milestones: (sid: string) => ['session', sid, 'milestones'] as const,
  tasks: (sid: string) => ['session', sid, 'tasks'] as const,
  threads: (sid: string) => ['session', sid, 'threads'] as const,
  comments: (threadId: string) => ['thread', threadId, 'comments'] as const,
  cancellations: (sid: string) => ['session', sid, 'cancellations'] as const,
  agenda: (eventId: string) => ['event', eventId, 'agenda'] as const,
  user: (id: string) => ['user', id] as const,
};

// ─── reads ───────────────────────────────────────────────────────────────────

export function useMilestones(sessionId: string) {
  return useQuery({
    queryKey: workspaceKeys.milestones(sessionId),
    queryFn: () =>
      http
        .get('/milestones', { params: { occurrenceId: sessionId } })
        .then((r) => r.data.data.milestones as Milestone[]),
  });
}

export function useTasks(sessionId: string) {
  return useQuery({
    queryKey: workspaceKeys.tasks(sessionId),
    queryFn: () =>
      http
        .get('/tasks', { params: { occurrenceId: sessionId } })
        .then((r) => r.data.data.tasks as Task[]),
  });
}

export function useThreads(sessionId: string) {
  return useQuery({
    queryKey: workspaceKeys.threads(sessionId),
    queryFn: () =>
      http
        .get('/threads', { params: { occurrenceId: sessionId } })
        .then((r) => r.data.data.threads as Thread[]),
  });
}

export function useComments(threadId: string | null) {
  return useQuery({
    queryKey: workspaceKeys.comments(threadId ?? ''),
    queryFn: () =>
      http
        .get('/thread-comments', { params: { threadId } })
        .then((r) => r.data.data.comments as ThreadComment[]),
    enabled: Boolean(threadId),
  });
}

export function useCancellations(sessionId: string) {
  return useQuery({
    queryKey: workspaceKeys.cancellations(sessionId),
    queryFn: () =>
      http
        .get('/cancellation-requests', { params: { occurrenceId: sessionId } })
        .then((r) => r.data.data.cancellationRequests as CancellationRequest[]),
  });
}

export function useAgenda(eventId: string | undefined) {
  return useQuery({
    queryKey: workspaceKeys.agenda(eventId ?? ''),
    queryFn: () =>
      http
        .get('/agenda-items', { params: { eventId } })
        .then((r) => r.data.data.agendaItems as AgendaItem[]),
    enabled: Boolean(eventId),
  });
}

/** Names of any users (comment authors may be Chairman / FC, outside the club). */
export function useUserNames(ids: Array<string | null | undefined>): Map<string, string> {
  const unique = [...new Set(ids.filter((x): x is string => Boolean(x)))];
  const results = useQueries({
    queries: unique.map((id) => ({
      queryKey: workspaceKeys.user(id),
      queryFn: () =>
        http.get(`/users/${id}`).then((r) => r.data.data.user as { id: string; name: string }),
      staleTime: 10 * 60_000,
    })),
  });
  const map = new Map<string, string>();
  results.forEach((q, i) => {
    if (q.data) map.set(unique[i], q.data.name);
  });
  return map;
}

// ─── writes ──────────────────────────────────────────────────────────────────

function useInvalidate() {
  const qc = useQueryClient();
  return (key: readonly unknown[]) => qc.invalidateQueries({ queryKey: key });
}

export function useSaveMilestone(sessionId: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, ...body }: Partial<Milestone> & { title: string }) =>
      id
        ? http.patch(`/milestones/${id}`, body).then(() => undefined)
        : http.post('/milestones', { ...body, occurrenceId: sessionId }).then(() => undefined),
    onSuccess: () => invalidate(workspaceKeys.milestones(sessionId)),
  });
}

export function useDeleteMilestone(sessionId: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (id: string) => http.delete(`/milestones/${id}`),
    onSuccess: () => {
      invalidate(workspaceKeys.milestones(sessionId));
      invalidate(workspaceKeys.tasks(sessionId));
    },
  });
}

export function useSaveTask(sessionId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: Partial<Task>) =>
      id ? http.patch(`/tasks/${id}`, body) : http.post('/tasks', body),
    // move / tick right away; the server answer replaces it
    onMutate: async (patch) => {
      if (!patch.id) return;
      await qc.cancelQueries({ queryKey: workspaceKeys.tasks(sessionId) });
      qc.setQueryData<Task[]>(workspaceKeys.tasks(sessionId), (list) =>
        list?.map((t) => (t.id === patch.id ? { ...t, ...patch } : t)),
      );
    },
    onSettled: () => qc.invalidateQueries({ queryKey: workspaceKeys.tasks(sessionId) }),
  });
}

export function useDeleteTask(sessionId: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (id: string) => http.delete(`/tasks/${id}`),
    onSuccess: () => invalidate(workspaceKeys.tasks(sessionId)),
  });
}

export function useCreateThread(sessionId: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (body: { title: string; body?: string }) =>
      http
        .post('/threads', { ...body, occurrenceId: sessionId })
        .then((r) => r.data.data.thread as Thread),
    onSuccess: () => invalidate(workspaceKeys.threads(sessionId)),
  });
}

export function useDeleteThread(sessionId: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (id: string) => http.delete(`/threads/${id}`),
    onSuccess: () => invalidate(workspaceKeys.threads(sessionId)),
  });
}

export function usePostComment(sessionId: string, threadId: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (body: { body: string; replyToId?: string | null }) =>
      http.post('/thread-comments', { ...body, threadId }),
    onSuccess: () => {
      invalidate(workspaceKeys.comments(threadId));
      invalidate(workspaceKeys.threads(sessionId));
    },
  });
}

export function useDeleteComment(sessionId: string, threadId: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (id: string) => http.delete(`/thread-comments/${id}`),
    onSuccess: () => {
      invalidate(workspaceKeys.comments(threadId));
      invalidate(workspaceKeys.threads(sessionId));
    },
  });
}

function useCancellationDone(sessionId: string) {
  const invalidate = useInvalidate();
  return () => {
    invalidate(workspaceKeys.cancellations(sessionId));
    invalidate(operationKeys.all);
  };
}

/** Chairman / FC: call the session off right away (PATCH /occurrences/:id). */
export function useCancelSession(sessionId: string) {
  const done = useCancellationDone(sessionId);
  return useMutation({
    mutationFn: (note: string) => http.patch(`/occurrences/${sessionId}`, { status: 'CANCELLED', note }),
    onSuccess: done,
  });
}

export function useRequestCancellation(sessionId: string) {
  const done = useCancellationDone(sessionId);
  return useMutation({
    mutationFn: (reason: string) =>
      http.post('/cancellation-requests', { occurrenceId: sessionId, reason }),
    onSuccess: done,
  });
}

export function useWithdrawCancellation(sessionId: string) {
  const done = useCancellationDone(sessionId);
  return useMutation({
    mutationFn: (id: string) => http.delete(`/cancellation-requests/${id}`),
    onSuccess: done,
  });
}

export function useDecideCancellation(sessionId: string) {
  const done = useCancellationDone(sessionId);
  return useMutation({
    mutationFn: ({
      id,
      status,
      decisionNote,
    }: {
      id: string;
      status: 'APPROVED' | 'REJECTED';
      decisionNote?: string;
    }) =>
      http.patch(`/cancellation-requests/${id}`, { status, decisionNote: decisionNote || null }),
    onSuccess: done,
  });
}
