import { useParams } from 'react-router';
import { RevisionWorkbench } from '@/features/budget-planning';

export default function FeedbackSubmissionPage() {
  const { submissionId } = useParams<{ submissionId: string }>();
  if (!submissionId) return null;
  return <RevisionWorkbench key={submissionId} submissionId={submissionId} />;
}
