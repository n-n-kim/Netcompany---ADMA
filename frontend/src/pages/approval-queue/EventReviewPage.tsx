import { useParams } from 'react-router';
import { CommentLinkModal, EventInfoReview } from '@/features/budget-review';

export default function EventReviewPage() {
  const { submissionId, eventId } = useParams<{ submissionId: string; eventId: string }>();
  if (!submissionId || !eventId) return null;
  return (
    <>
      <EventInfoReview planId={submissionId} eventId={eventId} />
      <CommentLinkModal submissionId={submissionId} />
    </>
  );
}
