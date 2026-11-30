import { useParams } from 'react-router';
import { LoadingBlock } from '@/components/common/kit';
import { EventOwnerProvider, RevisionWorkbench } from '@/features/budget-planning';
import { useAdhocOwner } from '@/features/adhoc/useAdhocOwner';

/** A round of an ad-hoc request: the revision workbench (events only, no annual purchase). */
export default function AdhocRoundPage() {
  const { requestId, submissionId } = useParams<{ requestId: string; submissionId: string }>();
  const { owner, isLoading } = useAdhocOwner(requestId);
  if (!submissionId) return null;
  if (isLoading) return <LoadingBlock label="Loading…" />;
  return (
    <EventOwnerProvider value={owner}>
      <RevisionWorkbench key={submissionId} submissionId={submissionId} />
    </EventOwnerProvider>
  );
}
