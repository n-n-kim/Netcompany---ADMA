import { useMemo } from 'react';
import { useParams } from 'react-router';
import { ErrorBlock, LoadingBlock } from '@/components/common/kit';
import { useRole } from '@/features/auth';
import { useCurrentFiscalYears } from '@/features/fiscal-year';
import { EventOwnerProvider, type EventOwner } from '@/features/budget-planning';
import { useEvent } from '@/features/budget-planning/api/usePlanning';
import { useAdhocOwner } from '@/features/adhoc/useAdhocOwner';
import CreateEventPage from '@/pages/planning/CreateEventPage';
import { todayVn } from '@/utils/format';

/**
 * The usual event editor for an ad-hoc event. One ad-hoc request = one event:
 * /planning/adhoc/new creates both on the first save, /planning/adhoc/events/:eventId/edit edits it.
 */
export default function AdhocEventEditorPage() {
  const { eventId } = useParams<{ eventId: string }>();
  return eventId ? <EditAdhocEvent eventId={eventId} /> : <NewAdhocEvent />;
}

function NewAdhocEvent() {
  const { isClubOwner, isClubMember } = useRole();
  const years = useCurrentFiscalYears();
  const operating = years.data?.operating ?? null;
  const owner = useMemo<EventOwner>(
    () => ({
      kind: 'ADHOC',
      id: undefined,
      fiscalYear: operating,
      canEdit: isClubOwner && operating?.status === 'OPERATING',
      isClubMember,
      latestSubmissionId: null,
      home: '/planning/adhoc',
      homeLabel: 'Ad-hoc Plan',
      createPath: '/planning/adhoc/new',
      editPath: (id) => `/planning/adhoc/events/${id}/edit`,
      minDate: todayVn(),
      // the first save creates the ad-hoc request together with the event
      ownerBody: { adhoc: true },
      missingMessage: 'No fiscal year is running now.',
    }),
    [operating, isClubOwner, isClubMember],
  );
  if (years.isLoading) return <LoadingBlock label="Loading…" />;
  return (
    <EventOwnerProvider value={owner}>
      <CreateEventPage />
    </EventOwnerProvider>
  );
}

function EditAdhocEvent({ eventId }: { eventId: string }) {
  const event = useEvent(eventId);
  const { owner, isLoading } = useAdhocOwner(event.data?.adhocRequestId ?? undefined);
  if (event.isLoading || (event.data?.adhocRequestId && isLoading))
    return <LoadingBlock label="Loading…" />;
  if (!event.data?.adhocRequestId)
    return <ErrorBlock message="This ad-hoc event does not exist or you cannot see it." />;
  return (
    <EventOwnerProvider value={owner}>
      <CreateEventPage />
    </EventOwnerProvider>
  );
}
