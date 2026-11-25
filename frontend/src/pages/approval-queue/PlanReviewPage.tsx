import { useParams } from 'react-router';
import { PlanReviewView } from '@/features/budget-review';

export default function PlanReviewPage() {
  const { planId } = useParams<{ planId: string }>();
  if (!planId) return null;
  return <PlanReviewView planId={planId} />;
}
