import { useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  createAgendaItemApi,
  createContributorAssignmentApi,
  createEventApi,
  createRecurrenceRuleApi,
  deleteAgendaItemApi,
  deleteContributorAssignmentApi,
  deleteEventApi,
  updateAgendaItemApi,
  updateContributorAssignmentApi,
  updateEventApi,
  updateRecurrenceRuleApi,
  type AgendaItemInput,
  type ContributorInput,
} from '../api/events.api';
import type { EventDto, RecurrenceRuleInput } from '../api/api.types';
import { eventKeys } from './useBudgetPlanning';

/** A child row of the form; `localId` is the id the form uses, mapped to the server id once saved. */
type WithLocalId<T> = T & { localId: string };

export interface EventSetupInput {
  versionId: string;
  event: {
    title: string;
    description: string | null;
    location: string;
    expectedParticipants: number;
  };
  rule: RecurrenceRuleInput;
  agenda: WithLocalId<AgendaItemInput>[];
  contributors: WithLocalId<ContributorInput>[];
}

/** localId → server id, for every row that already exists on the server. */
type IdMap = Record<string, string>;

export interface EventSetupState {
  event: EventDto;
  ruleId: string;
  agenda: IdMap;
  contributors: IdMap;
}

/**
 * Create / update one child list so the server matches the form:
 * rows without a server id are created, known rows updated, rows gone from the form deleted.
 * `ids` is updated as each call succeeds so a failure half-way keeps what was already saved.
 */
async function syncChildren<T extends { localId: string }>(
  rows: T[],
  ids: IdMap,
  api: {
    create: (row: T) => Promise<{ id: string }>;
    update: (serverId: string, row: T) => Promise<unknown>;
    remove: (serverId: string) => Promise<void>;
  },
): Promise<void> {
  const present = new Set(rows.map((r) => r.localId));

  for (const localId of Object.keys(ids)) {
    if (!present.has(localId)) {
      await api.remove(ids[localId]);
      delete ids[localId];
    }
  }

  for (const row of rows) {
    const serverId = ids[row.localId];
    if (serverId) {
      await api.update(serverId, row);
      continue;
    }
    ids[row.localId] = (await api.create(row)).id;
  }
}

async function syncAllChildren(input: EventSetupInput, state: EventSetupState): Promise<void> {
  const eventId = state.event.id;

  await syncChildren(input.agenda, state.agenda, {
    create: ({ localId: _l, ...body }) => createAgendaItemApi(eventId, body),
    update: (id, { localId: _l, ...body }) => updateAgendaItemApi(id, body),
    remove: deleteAgendaItemApi,
  });

  // Only role/responsibility are editable on an assignment; contributors are keyed by user
  // (localId === userId in the form), so changing the person means a different row.
  await syncChildren(input.contributors, state.contributors, {
    create: ({ localId: _l, ...body }) => createContributorAssignmentApi(eventId, body),
    update: (id, { role, responsibility }) => updateContributorAssignmentApi(id, { role, responsibility }),
    remove: deleteContributorAssignmentApi,
  });
}

/**
 * Save the "Create event" form with the granular API:
 *   POST /events → POST /recurrence-rules → agenda / contributors.
 * The first save creates everything (and removes the event again if any step fails, so no
 * half-built event is left behind). Later saves PATCH the event and rule and sync the child lists.
 */
async function saveEventSetup(input: EventSetupInput, state: EventSetupState | null): Promise<EventSetupState> {
  if (!state) {
    const event = await createEventApi({ budgetPlanVersionId: input.versionId, ...input.event });
    const created: EventSetupState = { event, ruleId: '', agenda: {}, contributors: {} };
    try {
      created.ruleId = (await createRecurrenceRuleApi(event.id, input.rule)).id;
      await syncAllChildren(input, created);
    } catch (error) {
      await deleteEventApi(event.id).catch(() => undefined);
      throw error;
    }
    return created;
  }

  state.event = await updateEventApi(state.event.id, input.event);
  if (state.ruleId) {
    await updateRecurrenceRuleApi(state.ruleId, input.rule);
  } else {
    // an event that was left without a schedule
    state.ruleId = (await createRecurrenceRuleApi(state.event.id, input.rule)).id;
  }
  await syncAllChildren(input, state);
  return state;
}

export function useSaveEventSetup() {
  const queryClient = useQueryClient();
  // Survives re-renders, and keeps partial progress when a save fails half-way.
  const stateRef = useRef<EventSetupState | null>(null);

  const mutation = useMutation({
    mutationFn: async (input: EventSetupInput) => {
      if (!stateRef.current) {
        stateRef.current = await saveEventSetup(input, null);
      } else {
        await saveEventSetup(input, stateRef.current);
      }
      return stateRef.current;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: eventKeys.all });
    },
  });

  /** Start from an event that already exists on the server (edit mode): the next save updates it. */
  const seed = (state: EventSetupState) => {
    if (!stateRef.current) stateRef.current = state;
  };

  return { save: mutation.mutateAsync, isPending: mutation.isPending, seed };
}
