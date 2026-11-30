import type { AgendaItem, Assignment, EventVendor } from '@/types/planning';
import { planningApi, type EventInput } from '../api/planningApi';
import { usePlanningMutation } from '../api/usePlanning';

export type AgendaDraft = { id?: string; title: string; startTime: string; endTime: string; description: string };
export type AssignmentDraft = { id?: string; userId: string; responsibility: string };

export interface EventInfoDraft {
  event: EventInput;
  agenda: AgendaDraft[];
  assignments: AssignmentDraft[];
  /** Vendors chosen for the event (section 5) */
  vendorIds: string[];
}

const t = (v: string) => (v ? (v.length === 5 ? `${v}:00` : v) : null);

/**
 * Saves step 1 of the event editor: the event with its dates (frontend state), then the agenda and
 * contributors as a diff against what the server has, then the vendor list. Returns the event id.
 */
export function useSaveEventInfo(owner: { budgetPlanId: string } | { adhocRequestId: string } | { adhoc: true } | null) {
  return usePlanningMutation(
    async ({
      eventId,
      draft,
      server,
    }: {
      eventId?: string;
      draft: EventInfoDraft;
      server: { agenda: AgendaItem[]; assignments: Assignment[]; eventVendors: EventVendor[] };
    }): Promise<string> => {
      const saved = eventId ? await planningApi.updateEvent(eventId, draft.event) : await planningApi.createEventFor(owner!, draft.event);
      const id = saved.id;

      // agenda
      const keepAgenda = new Set(draft.agenda.filter((a) => a.id).map((a) => a.id));
      for (const old of server.agenda) if (!keepAgenda.has(old.id)) await planningApi.deleteAgenda(old.id);
      for (const [index, a] of draft.agenda.entries()) {
        const body = { title: a.title.trim(), startTime: t(a.startTime), endTime: t(a.endTime), description: a.description.trim() || null, sortOrder: index };
        if (!a.id) {
          await planningApi.createAgenda({ eventId: id, ...body });
          continue;
        }
        const old = server.agenda.find((x) => x.id === a.id);
        const changed =
          !old || old.title !== body.title || old.startTime !== body.startTime || old.endTime !== body.endTime || old.description !== body.description || old.sortOrder !== index;
        if (changed) await planningApi.updateAgenda(a.id, body);
      }

      // contributors
      const keep = new Set(draft.assignments.filter((a) => a.id).map((a) => a.id));
      for (const old of server.assignments) if (!keep.has(old.id)) await planningApi.deleteAssignment(old.id);
      for (const a of draft.assignments) {
        if (!a.id) await planningApi.createAssignment({ eventId: id, userId: a.userId, responsibility: a.responsibility.trim() });
        else if (server.assignments.find((x) => x.id === a.id)?.responsibility !== a.responsibility.trim()) {
          await planningApi.updateAssignment(a.id, a.responsibility.trim());
        }
      }

      // vendors: the whole list is replaced when it changed
      const before = server.eventVendors.map((v) => v.vendorId).sort().join(',');
      if (before !== [...new Set(draft.vendorIds)].sort().join(',')) await planningApi.setEventVendors(id, draft.vendorIds);
      return id;
    },
  );
}
