import { useParams } from 'react-router';
import { CommentLinkModal, EventBudgetReview } from '@/features/budget-review';

export default function EventBudgetReviewPage() {
  const { submissionId, eventId } = useParams<{ submissionId: string; eventId: string }>();
  if (!submissionId || !eventId) return null;
  return (
    <>
      <EventBudgetReview planId={submissionId} eventId={eventId} />
      <CommentLinkModal submissionId={submissionId} />
    </>
  );
}
