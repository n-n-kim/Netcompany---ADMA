import { useMemo } from 'react';
import { REVIEW_PLANS } from '../mockData';
import { useReviewStore } from '../store/useReviewStore';
import { planStats, queueStatus, resolvePlan } from '../utils/review';

/** Every club's plan for the queue, with the reviewer's decisions applied. */
export function useReviewQueue() {
  const decisions = useReviewStore((s) => s.decisions);
  const comments = useReviewStore((s) => s.comments);
  const planStatus = useReviewStore((s) => s.planStatus);

  return useMemo(
    () =>
      REVIEW_PLANS.map((raw) => {
        const plan = resolvePlan(raw, { decisions, comments, planStatus });
        return { plan, stats: planStats(plan), status: queueStatus(raw, { decisions, comments, planStatus }) };
      }),
    [decisions, comments, planStatus],
  );
}

/** One plan (with decisions applied) and the actions the reviewer can take on it. */
export function useReviewPlan(planId?: string) {
  const queue = useReviewQueue();
  const store = useReviewStore();
  const entry = queue.find((q) => q.plan.id === planId);
  return { entry, store };
}
