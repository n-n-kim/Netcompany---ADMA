import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { PlanQueueStatus, ReviewComment, ReviewDecision } from '../types';

/**
 * Decisions taken by the reviewer in this browser, on top of the mock data.
 * Persisted so a demo survives a reload; `resetAll` goes back to the mock state.
 * Replaced by the review API later.
 */
interface ReviewState {
  /** key = budget item / annual item id, or `${eventId}:${section}` for an event section */
  decisions: Record<string, ReviewDecision>;
  /** comments added by the reviewer, by the same key */
  comments: Record<string, ReviewComment[]>;
  planStatus: Record<string, PlanQueueStatus>;
  decide: (key: string, decision: ReviewDecision) => void;
  decideMany: (keys: string[], decision: ReviewDecision) => void;
  addComment: (key: string, message: string) => void;
  setPlanStatus: (planId: string, status: PlanQueueStatus) => void;
  resetAll: () => void;
}

export const useReviewStore = create<ReviewState>()(
  persist(
    (set) => ({
      decisions: {},
      comments: {},
      planStatus: {},
      decide: (key, decision) => set((s) => ({ decisions: { ...s.decisions, [key]: decision } })),
      decideMany: (keys, decision) =>
        set((s) => ({
          decisions: { ...s.decisions, ...Object.fromEntries(keys.map((k) => [k, decision])) },
        })),
      addComment: (key, message) =>
        set((s) => ({
          comments: {
            ...s.comments,
            [key]: [
              ...(s.comments[key] ?? []),
              {
                id: `local-${Date.now()}`,
                author: 'You (Chairman)',
                message,
                createdAt: new Date().toISOString(),
              },
            ],
          },
        })),
      setPlanStatus: (planId, status) => set((s) => ({ planStatus: { ...s.planStatus, [planId]: status } })),
      resetAll: () => set({ decisions: {}, comments: {}, planStatus: {} }),
    }),
    { name: 'adma-review-demo' },
  ),
);
