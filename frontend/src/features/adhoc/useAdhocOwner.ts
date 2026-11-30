import { useMemo } from 'react';
import { useRole } from '@/features/auth';
import { useCurrentFiscalYears } from '@/features/fiscal-year';
import type { EventOwner } from '@/features/budget-planning';
import { todayVn } from '@/utils/format';
import { useAdhocRequest } from './api';

/**
 * The ad-hoc request as an event owner, for the shared event editor / revision workbench.
 * Same rules as the backend (PlanAccessService.ensureCanWriteAdhoc).
 */
export function useAdhocOwner(requestId: string | undefined) {
  const { isClubOwner, isClubMember } = useRole();
  const request = useAdhocRequest(requestId);
  const years = useCurrentFiscalYears();
  const r = request.data;
  // the request belongs to the year being operated
  const fiscalYear =
    years.data?.operating && r && years.data.operating.id === r.fiscalYearId
      ? years.data.operating
      : null;

  const owner = useMemo<EventOwner>(
    () => ({
      kind: 'ADHOC',
      id: r?.id,
      fiscalYear,
      canEdit:
        isClubOwner &&
        !!r &&
        (r.status === 'DRAFT' || r.status === 'CHANGES_REQUESTED') &&
        fiscalYear?.status === 'OPERATING',
      isClubMember,
      latestSubmissionId: r?.latestSubmissionId ?? null,
      home: `/planning/adhoc/${requestId}`,
      homeLabel: r?.code ?? 'Ad-hoc request',
      createPath: '/planning/adhoc/new',
      editPath: (eventId) => `/planning/adhoc/events/${eventId}/edit`,
      minDate: todayVn(),
      ownerBody: r ? { adhocRequestId: r.id } : null,
      missingMessage: 'This ad-hoc request could not be loaded.',
    }),
    [r, fiscalYear, isClubOwner, isClubMember, requestId],
  );

  return { owner, request, isLoading: request.isLoading || years.isLoading };
}
