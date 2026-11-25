import { useParams } from 'react-router';
import { EventBudgetReview } from '@/features/budget-review';

export default function EventBudgetReviewPage() {
  const { planId, eventId } = useParams<{ planId: string; eventId: string }>();
  if (!planId || !eventId) return null;
  return <EventBudgetReview planId={planId} eventId={eventId} />;
}
