import { useSearchParams } from 'react-router';
import type { PlanSnapshot, ReviewItem } from '@/types/planning';
import { useReviewItems, useSubmission } from '../api/useReview';
import { ReviewChatModal } from './ReviewChat';
import { describeTarget, fieldLabel } from './ReviewUi';

/** Where the thread of a review item lives: an annual purchase, an event (one of its budget items), or the plan. */
export type ThreadPlace = { kind: 'annual'; id: string } | { kind: 'event'; eventId: string; itemId?: string } | { kind: 'plan' };

export function locateReviewItem(snapshot: PlanSnapshot | undefined, item: Pick<ReviewItem, 'targetType' | 'targetId'>): ThreadPlace {
  const { targetType, targetId } = item;
  if (targetType === 'ANNUAL_PURCHASE_ITEM') return { kind: 'annual', id: targetId };
  if (targetType === 'EVENT') return { kind: 'event', eventId: targetId };
  for (const e of snapshot?.events ?? []) {
    if (e.items.some((i) => i.id === targetId)) return { kind: 'event', eventId: e.id, itemId: targetId };
    if ([...e.occurrences, ...e.agendaItems, ...e.assignments].some((x) => x.id === targetId)) return { kind: 'event', eventId: e.id };
  }
  return { kind: 'plan' };
}

export function threadTitle(snapshot: PlanSnapshot | undefined, item: ReviewItem) {
  const t = describeTarget(snapshot, item.targetType, item.targetId);
  return { title: item.fieldName ? `${t.label} · ${fieldLabel(item.fieldName)}` : t.label, subtitle: t.context };
}

/** Opens the discussion named by ?comment=<reviewItemId> (link of a comment notification) over the current page. */
export function CommentLinkModal({ submissionId }: { submissionId: string }) {
  const [params, setParams] = useSearchParams();
  const id = params.get('comment');
  const submission = useSubmission(id ? submissionId : undefined);
  const items = useReviewItems(id ? submissionId : undefined);
  const item = id ? items.data?.find((i) => i.id === id) : undefined;
  if (!item || !submission.data) return null;
  const { title, subtitle } = threadTitle(submission.data.snapshot, item);
  const close = () => {
    params.delete('comment');
    setParams(params, { replace: true });
  };
  return <ReviewChatModal submissionId={submissionId} reviewItem={item} title={title} subtitle={subtitle} onClose={close} />;
}
