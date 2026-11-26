import { useParams } from 'react-router';
import { PlanReviewView } from '@/features/budget-review';

export default function PlanReviewPage() {
  const { submissionId } = useParams<{ submissionId: string }>();
  if (!submissionId) return null;
  return <PlanReviewView key={submissionId} planId={submissionId} />;
}
