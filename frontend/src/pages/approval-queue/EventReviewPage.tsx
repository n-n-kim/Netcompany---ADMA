import { useParams } from 'react-router';
import { EventInfoReview } from '@/features/budget-review';

export default function EventReviewPage() {
  const { planId, eventId } = useParams<{ planId: string; eventId: string }>();
  if (!planId || !eventId) return null;
  return <EventInfoReview planId={planId} eventId={eventId} />;
}
