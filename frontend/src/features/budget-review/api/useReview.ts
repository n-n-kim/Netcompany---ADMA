import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { reviewApi, reviewKeys, type DecisionInput, type SubmissionFilters } from './reviewApi';

export const useReviewQueue = (params: { status?: string; q?: string; page?: number }, enabled = true) =>
  useQuery({ queryKey: reviewKeys.queue(params), queryFn: () => reviewApi.queue(params), placeholderData: keepPreviousData, enabled });

export const useSubmissions = (filters: SubmissionFilters, enabled = true) =>
  useQuery({
    queryKey: reviewKeys.submissions(filters),
    queryFn: () => reviewApi.submissions(filters),
    enabled,
    placeholderData: keepPreviousData,
  });

export const useSubmission = (id?: string) =>
  useQuery({ queryKey: reviewKeys.submission(id ?? ''), queryFn: () => reviewApi.submission(id!), enabled: Boolean(id) });

export const useReviewState = (id?: string) =>
  useQuery({ queryKey: reviewKeys.state(id ?? ''), queryFn: () => reviewApi.reviewState(id!), enabled: Boolean(id) });

export const useReviewItems = (id?: string) =>
  useQuery({ queryKey: reviewKeys.items(id ?? ''), queryFn: () => reviewApi.reviewItems(id!), enabled: Boolean(id) });

export const useComments = (id?: string) =>
  useQuery({ queryKey: reviewKeys.comments(id ?? ''), queryFn: () => reviewApi.comments(id!), enabled: Boolean(id) });

export const useClubs = () => useQuery({ queryKey: reviewKeys.clubs(), queryFn: reviewApi.clubs, staleTime: 300_000 });
export const useUsers = () => useQuery({ queryKey: reviewKeys.users(), queryFn: reviewApi.users, staleTime: 300_000 });

/** Every review mutation refreshes review data and the planning screens (plan status changes). */
function useReviewMutation<TArgs, TResult>(fn: (args: TArgs) => Promise<TResult>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: reviewKeys.all });
      qc.invalidateQueries({ queryKey: ['planning'] });
    },
  });
}

export const useSubmitPlan = () => useReviewMutation(({ planId }: { planId: string }) => reviewApi.submit(planId));
export const useWithdraw = () => useReviewMutation((id: string) => reviewApi.withdraw(id));
export const useStartReview = () => useReviewMutation((id: string) => reviewApi.startReview(id));
export const useCompleteReview = () => useReviewMutation(({ id, note }: { id: string; note?: string }) => reviewApi.complete(id, note));
export const useRejectSubmission = () => useReviewMutation(({ id, note }: { id: string; note: string }) => reviewApi.reject(id, note));
export const useDecide = () =>
  useReviewMutation(({ submissionId, input }: { submissionId: string; input: DecisionInput }) => reviewApi.decide(submissionId, input));
export const useDecideMany = () =>
  useReviewMutation(({ submissionId, items }: { submissionId: string; items: DecisionInput[] }) => reviewApi.decideMany(submissionId, items));
export const useClubResolution = () =>
  useReviewMutation(({ id, resolved }: { id: string; resolved: boolean }) => reviewApi.setClubResolution(id, resolved));
export const useUndoDecision = () => useReviewMutation((reviewItemId: string) => reviewApi.undo(reviewItemId));
export const usePostComment = () =>
  useReviewMutation(
    ({ submissionId, body, reviewItemId, replyToId }: { submissionId: string; body: string; reviewItemId?: string | null; replyToId?: string | null }) =>
      reviewApi.comment(submissionId, body, reviewItemId, replyToId),
  );
