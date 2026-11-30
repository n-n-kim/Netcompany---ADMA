import { http } from '@/lib/axios';
import type {
  BudgetPlan,
  Club,
  ClubMember,
  FiscalYear,
  Pagination,
  ReviewComment,
  ReviewDecision,
  ReviewItem,
  ReviewProgress,
  ReviewState,
  ReviewSubmission,
  SubmissionStatus,
  SubmitType,
} from '@/types/planning';

export interface QueueRow {
  queueStatus: import('../types').PlanQueueStatus;
  ownerName: string | null;
  budgetPlanId: string;
  planCode: string;
  planStatus: BudgetPlan['status'];
  hasPendingAdjustment: boolean;
  approvedTotal: number | null;
  clubId: string;
  clubName: string;
  latestSubmission: ReviewSubmission | null;
  progress: ReviewProgress | null;
  eventCount: number;
  annualPurchaseCount: number;
}

export interface ReviewQueue {
  fiscalYear: FiscalYear | null;
  rows: QueueRow[];
  /** per queue status, over the whole year */
  counts: Record<string, number>;
  /** latest submission of every club, over the whole year */
  requestedTotal: number;
  pagination: Pagination;
}

export interface SubmissionFilters {
  /** comma list of submission ids */
  ids?: string;
  status?: SubmissionStatus;
  adhocRequestId?: string;
  /** rounds of annual plans (default) or of ad-hoc requests */
  source?: 'PLAN' | 'ADHOC';
  submitType?: SubmitType;
  budgetPlanId?: string;
  fiscalYearId?: string;
  page?: number;
  limit?: number;
}

export interface DecisionInput {
  targetType: ReviewItem['targetType'];
  targetId: string;
  fieldName?: string | null;
  decision: Exclude<ReviewDecision, 'PENDING'>;
  comment?: string | null;
}

const clean = (o: object) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== ''));

export const reviewApi = {
  queue: (params: { status?: string; q?: string; page?: number; limit?: number }) =>
    http.get('/review-queue', { params: clean(params) }).then((r) => r.data.data as ReviewQueue),

  submissions: (filters: SubmissionFilters) =>
    http
      .get('/review-submissions', { params: clean({ limit: 20, ...filters }) })
      .then((r) => ({ rows: r.data.data.reviewSubmissions as ReviewSubmission[], pagination: r.data.data.pagination as Pagination })),
  submission: (id: string) => http.get(`/review-submissions/${id}`).then((r) => r.data.data.reviewSubmission as ReviewSubmission),
  reviewState: (id: string) => http.get(`/review-submissions/${id}/diff`).then((r) => r.data.data.reviewState as ReviewState),
  submit: (budgetPlanId: string) =>
    http.post('/review-submissions', { budgetPlanId }).then((r) => r.data.data.reviewSubmission as ReviewSubmission),
  withdraw: (id: string) => http.post(`/review-submissions/${id}/withdraw`).then((r) => r.data.data.reviewSubmission as ReviewSubmission),
  startReview: (id: string) => http.post(`/review-submissions/${id}/start-review`).then((r) => r.data.data.reviewSubmission as ReviewSubmission),
  complete: (id: string) =>
    http.post(`/review-submissions/${id}/complete`).then((r) => r.data.data.reviewSubmission as ReviewSubmission),
  reject: (id: string, decisionNote: string) =>
    http.post(`/review-submissions/${id}/reject`, { decisionNote }).then((r) => r.data.data.reviewSubmission as ReviewSubmission),

  reviewItems: (submissionId: string) =>
    http.get('/review-items', { params: { submissionId } }).then((r) => r.data.data.reviewItems as ReviewItem[]),
  decide: (submissionId: string, input: DecisionInput) =>
    http.put('/review-items', { submissionId, ...input }).then((r) => r.data.data.reviewItem as ReviewItem),
  decideMany: (submissionId: string, items: DecisionInput[]) =>
    http.put('/review-items/bulk', { submissionId, items }).then((r) => r.data.data.reviewItems as ReviewItem[]),
  undo: (reviewItemId: string) => http.delete(`/review-items/${reviewItemId}`),
  setClubResolution: (reviewItemId: string, resolved: boolean) =>
    http.patch(`/review-items/${reviewItemId}/club-resolution`, { resolved }).then((r) => r.data.data.reviewItem as ReviewItem),

  comments: (submissionId: string) =>
    http.get('/review-comments', { params: { submissionId } }).then((r) => r.data.data.reviewComments as ReviewComment[]),
  comment: (submissionId: string, body: string, reviewItemId?: string | null, replyToId?: string | null) =>
    http.post('/review-comments', { submissionId, reviewItemId: reviewItemId ?? null, replyToId: replyToId ?? null, body }).then((r) => r.data.data.reviewComment as ReviewComment),

  clubs: () => http.get('/clubs', { params: { limit: 100 } }).then((r) => r.data.data.clubList as Club[]),
  users: () => http.get('/users', { params: { limit: 50 } }).then((r) => r.data.data.userList as ClubMember[]),
};

export const reviewKeys = {
  all: ['review'] as const,
  queue: (params: object) => [...reviewKeys.all, 'queue', params] as const,
  submissions: (filters: object) => [...reviewKeys.all, 'submissions', filters] as const,
  submission: (id: string) => [...reviewKeys.all, 'submission', id] as const,
  state: (id: string) => [...reviewKeys.all, 'state', id] as const,
  items: (id: string) => [...reviewKeys.all, 'items', id] as const,
  comments: (id: string) => [...reviewKeys.all, 'comments', id] as const,
  clubs: () => [...reviewKeys.all, 'clubs'] as const,
  users: () => [...reviewKeys.all, 'users'] as const,
};
