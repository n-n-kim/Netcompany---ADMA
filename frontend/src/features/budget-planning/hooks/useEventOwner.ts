import { createContext, useContext } from 'react';
import type { FiscalYear } from '@/types/planning';
import { useCurrentPlan } from './useCurrentPlan';

/**
 * What the events being edited belong to: the club's annual plan (default) or an ad-hoc request.
 * The event editor and the revision workbench read it, so the same screens serve both.
 */
export interface EventOwner {
  kind: 'PLAN' | 'ADHOC';
  /** plan id / ad-hoc request id */
  id: string | undefined;
  /** the year the events happen in */
  fiscalYear: FiscalYear | null;
  /** the events can be changed now (same rules as the backend) */
  canEdit: boolean;
  isClubMember: boolean;
  /** the latest round (only it can be worked on) */
  latestSubmissionId: string | null;
  /** where the editor goes back to */
  home: string;
  homeLabel: string;
  createPath: string;
  editPath: (eventId: string) => string;
  /** first date an event may use (ad-hoc: today) */
  minDate: string | null;
  /** what POST /events receives to attach the event ({ adhoc: true } = a new ad-hoc request with it) */
  ownerBody: { budgetPlanId: string } | { adhocRequestId: string } | { adhoc: true } | null;
  /** shown when there is nothing to attach the event to */
  missingMessage: string;
}

const EventOwnerContext = createContext<EventOwner | null>(null);
export const EventOwnerProvider = EventOwnerContext.Provider;

/** The owner set by an ad-hoc page, else the club's plan of the planning year. */
export function useEventOwner(): EventOwner {
  const provided = useContext(EventOwnerContext);
  const current = useCurrentPlan();
  if (provided) return provided;
  return {
    kind: 'PLAN',
    id: current.plan?.id,
    fiscalYear: current.fiscalYear,
    canEdit: current.canEdit,
    isClubMember: current.isClubMember,
    latestSubmissionId: current.plan?.latestSubmissionId ?? null,
    home: '/planning/budget',
    homeLabel: 'Setup Plan',
    createPath: '/planning/events/create',
    editPath: (eventId) => `/planning/events/${eventId}/edit`,
    minDate: null,
    ownerBody: current.plan ? { budgetPlanId: current.plan.id } : null,
    missingMessage: 'Your club has no budget plan for the planning year.',
  };
}
