import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { ArrowRight, CalendarDays, Check, ChevronRight, ClipboardList, Package, Pencil, ShoppingCart, X } from 'lucide-react';
import { getApiErrorMessage } from '@/utils/api-error';
import { cn } from '@/lib/utils';
import { formatVnd } from '@/utils/format';
import {
  ChatButton,
  fieldLabel,
  locateReviewItem,
  ResolveToggle,
  ReviewChatModal,
  threadTitle,
  useComments,
  useReviewItems,
  useSubmission,
} from '@/features/budget-review';
import type { AgendaItem, Assignment, ClubMember, Item, ItemCategory, Occurrence, PlanEvent, ReviewItem, Vendor } from '@/types/planning';
import { snapshotEventVendorIds } from '@/types/planning';
import { useEventEditorData } from '../hooks/useEventEditor';
import { planningApi } from '../api/planningApi';
import { useAnnual, useEventBudget, usePlanningMutation } from '../api/usePlanning';
import { WorkbenchItems } from './WorkbenchItems';
import { WorkbenchAnnual } from './WorkbenchAnnual';
import { VendorSelect } from './VendorSelect';
import { useEventOwner } from '../hooks/useEventOwner';
import { frequencyLabel } from '../utils/buildSetupPlan';

type SectionKey = 'basic' | 'recurrence' | 'agenda' | 'contributors' | 'vendors';
const SECTIONS: Array<{ key: SectionKey; title: string; fields: string[] }> = [
  { key: 'basic', title: 'Basic Info', fields: ['title', 'description', 'location', 'expectedParticipants'] },
  { key: 'recurrence', title: 'Recurrence & Sessions', fields: ['schedule', 'startDate', 'endDate', 'startTime'] },
  { key: 'agenda', title: 'Agenda & Timeline', fields: ['agendaItems'] },
  { key: 'contributors', title: 'Contributors & Team', fields: ['assignments'] },
  { key: 'vendors', title: 'Vendors & Suppliers', fields: ['vendors'] },
];

/** The pieces of one event, from a snapshot or from the live plan. */
interface EventView {
  event: PlanEvent;
  occurrences: Occurrence[];
  agenda: AgendaItem[];
  assignments: Assignment[];
  /** vendors chosen for the event (section 5) */
  vendorIds: string[];
  items: Array<Item & { sessionCount: number; lineTotal?: number }>;
}

const hhmm = (t: string | null | undefined) => (t ? t.slice(0, 5) : '');
const planned = (o: Occurrence[]) => o.filter((x) => x.status === 'PLANNED' || x.status === 'SCHEDULED' || x.status === 'COMPLETED');

/** Display value of a field (same text for both columns, so equal text = kept). */
function fieldValue(field: string, v: EventView, members: Map<string, ClubMember>, vendors: Map<string, Vendor>): string {
  const e = v.event;
  switch (field) {
    case 'title':
      return e.title;
    case 'description':
      return e.description || '—';
    case 'location':
      return e.location || '—';
    case 'expectedParticipants':
      return `${e.expectedParticipants} participants`;
    case 'schedule':
      return `${frequencyLabel(e.frequency, e.recurrenceRule)} · ${planned(v.occurrences).length} sessions`;
    case 'startDate':
      return e.startDate;
    case 'endDate':
      return e.endDate;
    case 'startTime':
      return e.startTime ? `${hhmm(e.startTime)} – ${hhmm(e.endTime)}` : 'All day';
    case 'agendaItems':
      return v.agenda.length
        ? [...v.agenda].sort((a, b) => a.sortOrder - b.sortOrder).map((a) => `${a.startTime ? `${hhmm(a.startTime)}–${hhmm(a.endTime)} ` : ''}${a.title}`).join('\n')
        : 'No agenda';
    case 'assignments':
      return v.assignments.length
        ? v.assignments.map((a) => `${members.get(a.userId)?.name ?? 'Member'}${a.responsibility ? ` — ${a.responsibility}` : ''}`).join('\n')
        : 'No contributor';
    case 'vendors':
      return v.vendorIds.length ? v.vendorIds.map((id) => vendors.get(id)?.name ?? 'Vendor').join(', ') : 'No vendor';
    default:
      return '—';
  }
}

/** Record fields (agenda lines, contributors, vendors) listed one record per row; null for plain fields. */
function recordsOf(field: string, v: EventView, members: Map<string, ClubMember>, vendors: Map<string, Vendor>): { id: string; text: string }[] | null {
  switch (field) {
    case 'agendaItems':
      return [...v.agenda]
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((a) => ({ id: a.id, text: `${a.startTime ? `${hhmm(a.startTime)}–${hhmm(a.endTime)} ` : ''}${a.title}` }));
    case 'assignments':
      return v.assignments.map((a) => ({ id: a.id, text: `${members.get(a.userId)?.name ?? 'Member'}${a.responsibility ? ` — ${a.responsibility}` : ''}` }));
    case 'vendors':
      return v.vendorIds.map((id) => ({ id, text: vendors.get(id)?.name ?? 'Vendor' }));
    default:
      return null;
  }
}

const RECORD_EMPTY: Record<string, string> = { agendaItems: 'No agenda', assignments: 'No contributor', vendors: 'No vendor' };

const FIELD_TITLE: Record<string, string> = {
  title: 'Event title',
  description: 'Event description',
  location: 'Venue location',
  expectedParticipants: 'Attendance scale',
  schedule: 'Recurrence rule',
  startDate: 'Start date',
  endDate: 'End date',
  startTime: 'Session time',
  agendaItems: 'Agenda timeline',
  assignments: 'Contributors',
  vendors: 'Vendors used',
};

function ChairmanNote({ request, about }: { request: ReviewItem; about?: string }) {
  return (
    <div className="mt-2 rounded-md border border-[#FBD38D] bg-[#FFFAF0] px-3 py-2 text-[12px] text-[#744210]">
      <strong>Chairman note{about ? ` (${about})` : ''}:</strong> &ldquo;{request.comment}&rdquo;
    </div>
  );
}

/** Plan Revision Workbench: the round's snapshot (left) against the current draft (right), event by event. */
export function RevisionWorkbench({ submissionId }: { submissionId: string }) {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  // the club's plan, or the ad-hoc request the round belongs to
  const owner = useEventOwner();
  const adhoc = owner.kind === 'ADHOC';
  const submission = useSubmission(submissionId);
  const reviewItems = useReviewItems(submissionId);
  const snapshot = submission.data?.snapshot;
  const requests = useMemo(() => (reviewItems.data ?? []).filter((i) => i.decision === 'CHANGE_REQUESTED' || i.decision === 'REJECTED'), [reviewItems.data]);

  // Events with requests first.
  const events = useMemo(() => {
    const list = snapshot?.events ?? [];
    const asked = (id: string, items: string[]) => requests.some((r) => r.targetId === id || items.includes(r.targetId));
    return [...list].sort((a, b) => Number(asked(b.id, b.items.map((i) => i.id))) - Number(asked(a.id, a.items.map((i) => i.id))));
  }, [snapshot, requests]);
  // No param: the round's overview (its events and annual purchases); ?event=<id> or ?view=annual opens one.
  const eventId = params.get('event') ?? undefined;
  const mode: 'overview' | 'event' | 'annual' = eventId ? 'event' : params.get('view') === 'annual' ? 'annual' : 'overview';
  const liveAnnual = useAnnual(adhoc ? undefined : owner.id);
  const original = snapshot?.events.find((e) => e.id === eventId);
  const live = useEventEditorData(eventId);
  const [tab, setTab] = useState<'info' | 'items'>('info');
  /** The change request whose discussion is open. */
  const [chat, setChat] = useState<{ item: ReviewItem; title: string; subtitle?: string } | null>(null);
  const comments = useComments(submissionId);
  // ?comment=<reviewItemId> (comment notification): open the event / annual purchases it is about, then its discussion
  const threadId = params.get('comment');
  useEffect(() => {
    if (!threadId || !reviewItems.data || !snapshot) return;
    const item = reviewItems.data.find((i) => i.id === threadId);
    const next = new URLSearchParams(params);
    next.delete('comment');
    next.delete('event');
    next.delete('view');
    if (item) {
      const place = locateReviewItem(snapshot, item);
      if (place.kind === 'event') next.set('event', place.eventId);
      if (place.kind === 'annual') next.set('view', 'annual');
      setTab(place.kind === 'event' && place.itemId ? 'items' : 'info');
      setChat({ item, ...threadTitle(snapshot, item) });
    }
    setParams(next, { replace: true });
  }, [threadId, reviewItems.data, snapshot, params, setParams]);
  const liveBudget = useEventBudget(eventId);
  /** Inline edit of a basic field of the current event. */
  const [editField, setEditField] = useState<{ field: string; value: string } | null>(null);
  const saveEvent = usePlanningMutation(({ id, body }: { id: string; body: Record<string, unknown> }) => planningApi.updateEvent(id, body));
  /** Inline edit of one record of the current event: an agenda line, a contributor's responsibility, or a vendor. */
  const [editRecord, setEditRecord] = useState<{ field: string; id: string; title: string; start: string; end: string } | null>(null);
  const saveRecord = usePlanningMutation(async (r: { field: string; id: string; title: string; start: string; end: string; itemIds: string[] }) => {
    if (r.field === 'agendaItems') {
      await planningApi.updateAgenda(r.id, { title: r.title.trim(), startTime: r.start || null, endTime: r.end || null });
    } else if (r.field === 'assignments') {
      await planningApi.updateAssignment(r.id, r.title.trim());
    } else if (r.field === 'vendors' && live.event) {
      // Swap the vendor in the event's list, and move the items that used the old one to the new one.
      const eventId = live.event.id;
      const list = live.eventVendors.map((v) => v.vendorId);
      const next = r.title || null;
      if (next && !list.includes(next)) await planningApi.setEventVendors(eventId, [...list, next]);
      await Promise.all(r.itemIds.map((id) => planningApi.updateItem(id, { vendorId: next })));
      const final = list.filter((id) => id !== r.id);
      if (next && !final.includes(next)) final.push(next);
      await planningApi.setEventVendors(eventId, final);
    }
  });
  const chatCount = (reviewItemId: string) => (comments.data ?? []).filter((c) => c.reviewItemId === reviewItemId).length;
  const [section, setSection] = useState<SectionKey>('basic');

  const members = useMemo(() => new Map(live.members.map((m) => [m.id, m])), [live.members]);
  const vendorMap = useMemo(() => new Map([...(snapshot?.vendors ?? []), ...live.vendors].map((v) => [v.id, v])), [snapshot, live.vendors]);
  const categoryName = useMemo(
    () => new Map<string, string>([...(snapshot?.categories ?? []), ...live.categories].map((c: ItemCategory) => [c.id, c.name])),
    [snapshot, live.categories],
  );

  if (submission.isLoading) return <p className="py-16 text-center text-[13px] text-text-muted">Loading…</p>;
  if (!submission.data || !snapshot) return <p className="py-16 text-center text-[13px] text-text-muted">This submission does not exist.</p>;

  const s = submission.data;
  const originalView: EventView | null = original
    ? {
        event: original,
        occurrences: original.occurrences,
        agenda: original.agendaItems,
        assignments: original.assignments,
        vendorIds: snapshotEventVendorIds(original),
        items: original.items,
      }
    : null;
  const liveSessions = planned(live.occurrences).map((o) => o.id);
  const liveView: EventView | null = live.event
    ? {
        event: live.event,
        occurrences: live.occurrences,
        agenda: live.agenda,
        assignments: live.assignments,
        vendorIds: live.eventVendors.map((v) => v.vendorId),
        items: live.items.map((i) => ({ ...i, sessionCount: live.selections.filter((x) => x.itemId === i.id && liveSessions.includes(x.occurrenceId)).length })),
      }
    : null;

  const eventRequests = requests.filter((r) => r.targetType === 'EVENT' && r.targetId === eventId);
  // A field, or one record of it (agendaItems:<id>, assignments:<id>, vendors:<id>); a request on the whole event shows on the title.
  const requestsFor = (field: string) =>
    eventRequests.filter((r) => r.fieldName === field || r.fieldName?.startsWith(`${field}:`) || (r.fieldName === null && field === 'title'));
  const requestFor = (field: string) => requestsFor(field)[0];
  /** Which record a record request is about, e.g. the agenda line title. */
  const recordName = (fieldName: string | null) => {
    const m = fieldName ? /^(agendaItems|assignments|vendors):(.+)$/.exec(fieldName) : null;
    if (!m) return undefined;
    const [, kind, id] = m;
    if (kind === 'agendaItems') return original?.agendaItems.find((a) => a.id === id)?.title ?? 'Agenda item';
    if (kind === 'assignments') {
      const a = original?.assignments.find((x) => x.id === id);
      return a ? members.get(a.userId)?.name ?? 'Contributor' : 'Contributor';
    }
    return vendorMap.get(id)?.name ?? 'Vendor';
  };
  const itemIds = new Set([...(original?.items ?? []).map((i) => i.id), ...live.items.map((i) => i.id)]);
  const itemRequests = requests.filter((r) => r.targetType === 'ITEM' && itemIds.has(r.targetId));
  const sectionNeedsFix = (k: SectionKey) => SECTIONS.find((x) => x.key === k)!.fields.some((f) => requestsFor(f).some((r) => !r.clubResolvedAt));
  const active = SECTIONS.find((x) => x.key === section)!;
  const activeIndex = SECTIONS.indexOf(active);
  // Only the latest round of the plan can be worked on, and only while the plan can be edited.
  const isLatest = owner.latestSubmissionId === s.id;
  const canEdit = owner.canEdit && isLatest && Boolean(live.event);
  const lineTotals = new Map((liveBudget.data?.eventId === live.event?.id ? liveBudget.data?.items ?? [] : []).map((x) => [x.itemId, x.lineTotal]));
  const INLINE_FIELDS = ['title', 'description', 'location', 'expectedParticipants'];
  const commitField = () => {
    if (!editField || !live.event) return;
    const value =
      editField.field === 'expectedParticipants' ? Math.max(0, Math.round(Number(editField.value) || 0)) : editField.value.trim() || (editField.field === 'title' ? live.event.title : null);
    saveEvent.mutate(
      { id: live.event.id, body: { [editField.field]: value } },
      {
        onSuccess: () => {
          toast.success('Saved.');
          setEditField(null);
        },
        onError: (e) => toast.error(getApiErrorMessage(e, 'Could not save.')),
      },
    );
  };
  const editLink = live.event ? owner.editPath(live.event.id) : null;
  const annualRequests = requests.filter((r) => r.targetType === 'ANNUAL_PURCHASE_ITEM');
  const annualToFix = annualRequests.filter((r) => !r.clubResolvedAt).length;
  const eventToFix = (e: (typeof events)[number]) => requests.filter((r) => !r.clubResolvedAt && (r.targetId === e.id || e.items.some((i) => i.id === r.targetId))).length;
  const canEditPlan = owner.canEdit && isLatest;
  const annualTotal = snapshot.annualPurchases.reduce((sum, a) => sum + Number(a.unitPrice) * Number(a.quantity), 0);
  const OVERVIEW_GRID = 'grid grid-cols-[130px_minmax(0,2fr)_minmax(0,1fr)_140px_110px_80px] gap-3 items-center px-4';
  const startRecordEdit = (field: string, id: string) => {
    if (field === 'agendaItems') {
      const a = live.agenda.find((x) => x.id === id);
      if (a) setEditRecord({ field, id, title: a.title, start: a.startTime ? hhmm(a.startTime) : '', end: a.endTime ? hhmm(a.endTime) : '' });
    } else if (field === 'assignments') {
      const a = live.assignments.find((x) => x.id === id);
      if (a) setEditRecord({ field, id, title: a.responsibility, start: '', end: '' });
    } else setEditRecord({ field, id, title: id, start: '', end: '' });
  };
  const commitRecord = () => {
    if (!editRecord) return;
    if (editRecord.field === 'agendaItems' && !editRecord.title.trim()) return toast.error('Agenda title is required.');
    if (editRecord.field === 'assignments' && !editRecord.title.trim()) return toast.error('Responsibility is required.');
    if (editRecord.field === 'vendors' && editRecord.title === editRecord.id) return setEditRecord(null);
    const itemIds = editRecord.field === 'vendors' ? live.items.filter((i) => i.vendorId === editRecord.id).map((i) => i.id) : [];
    saveRecord.mutate(
      { ...editRecord, itemIds },
      {
        onSuccess: () => {
          toast.success('Saved.');
          setEditRecord(null);
        },
        onError: (e) => toast.error(getApiErrorMessage(e, 'Could not save.')),
      },
    );
  };
  const RECORD_FIELD = 'h-8 rounded-md border border-[#103633] bg-white px-2 text-[13px] focus:outline-none';

  return (
    <div className="flex flex-col gap-4">
      <div>
        <nav className="flex items-center gap-1.5 text-[12px] text-text-muted flex-wrap">
          <Link to={adhoc ? '/planning/adhoc' : '/planning/budget'} className="hover:text-[#103633] hover:underline">
            {adhoc ? 'Ad-hoc Plan' : 'Budget Planning'}
          </Link>
          <ChevronRight size={12} className="opacity-60" />
          <Link to={adhoc ? owner.home : '/planning/feedback'} className="hover:text-[#103633] hover:underline">
            {adhoc ? owner.homeLabel : 'Budget Adjustment'}
          </Link>
          <ChevronRight size={12} className="opacity-60" />
          {mode === 'overview' ? (
            <span className="font-mono font-semibold text-text-primary">Round #{s.sequenceNo}</span>
          ) : (
            <>
              <button type="button" onClick={() => setParams({}, { replace: false })} className="hover:text-[#103633] hover:underline">
                Round #{s.sequenceNo}
              </button>
              <ChevronRight size={12} className="opacity-60" />
              <span className="font-mono font-semibold text-text-primary">{mode === 'annual' ? 'Annual purchases' : original?.title ?? 'Event'}</span>
            </>
          )}
        </nav>
        <div className="flex items-center justify-between gap-3 mt-1.5 flex-wrap">
          <h1 className="text-[22px] font-bold tracking-tight text-text-primary">
            Plan Revision Workbench{mode === 'event' && original ? ` — ${original.title}` : mode === 'annual' ? ' — Annual purchases' : ''}
          </h1>
          <div className="flex items-center gap-2">
            {mode !== 'overview' && (
            <select
              value={mode === 'annual' ? '__annual' : eventId ?? ''}
              onChange={(e) => setParams(e.target.value === '__annual' ? { view: 'annual' } : { event: e.target.value }, { replace: true })}
              className="rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-[13px] font-semibold focus:outline-none focus:border-[#103633]"
            >
              {events.map((e) => {
                const n = requests.filter((r) => !r.clubResolvedAt && (r.targetId === e.id || e.items.some((i) => i.id === r.targetId))).length;
                return (
                  <option key={e.id} value={e.id}>
                    {e.title}
                    {n ? ` (${n} to fix)` : ''}
                  </option>
                );
              })}
              {!adhoc && (
                <option value="__annual">
                  Annual purchases{annualToFix ? ` (${annualToFix} to fix)` : ''}
                </option>
              )}
            </select>
            )}
            {mode === 'event' && canEdit && editLink && (
              <button
                type="button"
                onClick={() => navigate(editLink)}
                className="flex items-center gap-1.5 px-4 py-2 text-[13px] font-bold text-white bg-[#103633] rounded-md hover:bg-[#164844]"
              >
                <Pencil size={13} /> Edit this event
              </button>
            )}
          </div>
        </div>
        {s.decisionNote && (
          <p className="mt-2 rounded-md border border-[#FBD38D] bg-[#FFFAF0] px-3 py-2 text-[12px] text-[#744210]">
            <strong>Chairman:</strong> {s.decisionNote}
          </p>
        )}
      </div>

      {mode === 'overview' && (
        <div className="bg-white rounded-lg border border-[#EDF2F7] shadow-sm">
          <div className={cn(OVERVIEW_GRID, 'py-3 border-b border-[#EDF2F7] text-[10px] font-semibold uppercase tracking-wider text-text-muted')}>
            <span>Type</span>
            <span>Name</span>
            <span>Detail</span>
            <span className="text-right">Total</span>
            <span>Requests</span>
            <span className="text-right">Action</span>
          </div>
          {events.map((e) => {
            const n = eventToFix(e);
            return (
              <button
                key={e.id}
                type="button"
                onClick={() => setParams({ event: e.id })}
                className={cn(OVERVIEW_GRID, 'w-full py-3.5 border-b border-[#F1F5F5] text-left text-[13px] hover:bg-[#F7FAFA]')}
              >
                <span className="flex items-center gap-1.5 text-[12px] font-semibold text-[#103633]">
                  <CalendarDays size={14} /> Event
                </span>
                <span className="truncate font-semibold text-text-primary">{e.title}</span>
                <span className="truncate text-[12px] text-text-secondary">
                  {planned(e.occurrences).length} sessions · {e.items.length} items
                </span>
                <span className="text-right tabular-nums font-semibold">{formatVnd(e.total)} ₫</span>
                <span>
                  {n > 0 ? (
                    <span className="rounded border border-[#F6E05E] bg-[#FFFAEB] px-1.5 py-0.5 text-[10px] font-bold text-[#B7791F]">{n} to fix</span>
                  ) : (
                    <span className="text-[12px] text-text-muted">—</span>
                  )}
                </span>
                <span className="flex items-center justify-end gap-1 text-[12px] font-bold text-[#103633]">
                  Open <ArrowRight size={13} />
                </span>
              </button>
            );
          })}
          {!adhoc && (
          <button
            type="button"
            onClick={() => setParams({ view: 'annual' })}
            className={cn(OVERVIEW_GRID, 'w-full py-3.5 text-left text-[13px] hover:bg-[#F7FAFA] rounded-b-lg')}
          >
            <span className="flex items-center gap-1.5 text-[12px] font-semibold text-[#6B46C1]">
              <ShoppingCart size={14} /> Annual
            </span>
            <span className="truncate font-semibold text-text-primary">Annual purchases</span>
            <span className="truncate text-[12px] text-text-secondary">{snapshot.annualPurchases.length} items</span>
            <span className="text-right tabular-nums font-semibold">{formatVnd(annualTotal)} ₫</span>
            <span>
              {annualToFix > 0 ? (
                <span className="rounded border border-[#F6E05E] bg-[#FFFAEB] px-1.5 py-0.5 text-[10px] font-bold text-[#B7791F]">{annualToFix} to fix</span>
              ) : (
                <span className="text-[12px] text-text-muted">—</span>
              )}
            </span>
            <span className="flex items-center justify-end gap-1 text-[12px] font-bold text-[#103633]">
              Open <ArrowRight size={13} />
            </span>
          </button>
          )}
        </div>
      )}

      {mode === 'annual' && !adhoc && (
        <div className="p-4 pb-40 grid grid-cols-2 gap-4 items-start bg-[#F6FAFA] rounded-lg border border-[#EDF2F7]">
          <section className="flex min-w-0 flex-col gap-3">
            <h3 className="flex items-center gap-2 text-[13px] font-bold text-text-primary">
              Original Information
            </h3>
            <WorkbenchAnnual
              mode="original"
              items={snapshot.annualPurchases}
              vendors={vendorMap}
              requests={annualRequests}
              canResolve={isLatest && owner.isClubMember}
              chatCount={chatCount}
              onChat={(r, itemName) => setChat({ item: r, title: `${itemName} · ${fieldLabel(r.fieldName)}`, subtitle: 'Annual purchases' })}
            />
          </section>
          <section className="flex min-w-0 flex-col gap-3">
            <h3 className="flex items-center gap-2 text-[13px] font-bold text-text-primary">
              Proposal
            </h3>
            <WorkbenchAnnual mode="current" items={liveAnnual.data ?? []} vendors={vendorMap} editable={canEditPlan} />
          </section>
        </div>
      )}

      {mode === 'event' && (events.length === 0 ? (
        <div className="bg-white rounded-lg border border-[#EDF2F7] py-12 text-center text-[13px] text-text-muted">This round has no event.</div>
      ) : (
        <div className="bg-white rounded-lg border border-[#EDF2F7] shadow-sm">
          {/* Tabs */}
          <div className="flex items-center gap-6 px-4 border-b border-[#EDF2F7]">
            <button
              type="button"
              onClick={() => setTab('info')}
              className={cn('flex items-center gap-2 py-3 text-[13px] font-bold border-b-2 -mb-px', tab === 'info' ? 'border-[#103633] text-[#103633]' : 'border-transparent text-text-muted')}
            >
              <ClipboardList size={15} /> Event Info
            </button>
            <button
              type="button"
              onClick={() => setTab('items')}
              className={cn('flex items-center gap-2 py-3 text-[13px] font-bold border-b-2 -mb-px', tab === 'items' ? 'border-[#103633] text-[#103633]' : 'border-transparent text-text-muted')}
            >
              <Package size={15} /> Event Items
              {itemRequests.some((r) => !r.clubResolvedAt) && (
                <span className="rounded border border-[#F6E05E] bg-[#FFFAEB] px-1.5 text-[10px] font-bold text-[#B7791F]">{itemRequests.filter((r) => !r.clubResolvedAt).length} to fix</span>
              )}
            </button>
          </div>

          {tab === 'info' ? (
            <>
              {/* Section pills */}
              <div className="flex items-center gap-2 px-4 py-3 border-b border-[#EDF2F7] flex-wrap">
                {SECTIONS.map((x, i) => (
                  <button
                    key={x.key}
                    type="button"
                    onClick={() => setSection(x.key)}
                    className={cn(
                      'flex items-center gap-2 rounded-full px-3 py-1.5 text-[12px] font-semibold border transition-colors',
                      section === x.key ? 'bg-[#103633] border-[#103633] text-white' : 'border-transparent text-text-secondary hover:bg-[#F7FAFA]',
                    )}
                  >
                    <span className={cn('size-5 rounded-full flex items-center justify-center text-[10px]', section === x.key ? 'bg-white text-[#103633]' : 'bg-[#EDF2F7]')}>{i + 1}</span>
                    {x.title}
                    {sectionNeedsFix(x.key) && <span className="rounded bg-[#F6E05E] px-1.5 text-[9px] font-bold uppercase text-[#744210]">Need fix</span>}
                  </button>
                ))}
              </div>

              {/* Column headers */}
              <div className="grid grid-cols-2 gap-0 border-b border-[#EDF2F7]">
                <div className="flex items-center justify-between px-4 py-3 bg-[#F7FAFA]">
                  <span className="flex items-center gap-2 text-[14px] font-bold text-text-primary">
                    Original Information
                  </span>
                  <span className="text-[11px] font-mono text-text-muted">Round {s.sequenceNo} snapshot</span>
                </div>
                <div className="flex items-center justify-between px-4 py-3 bg-[#F0FFF4] border-l border-[#EDF2F7]">
                  <span className="flex items-center gap-2 text-[14px] font-bold text-text-primary">
                    Proposal
                  </span>
                  <span className="text-[11px] font-mono text-[#276749]">Current plan</span>
                </div>
              </div>

              <div className="px-4 py-3 border-b border-[#EDF2F7] text-[13px] font-bold text-text-primary">
                Section {activeIndex + 1}: {active.title}
              </div>

              {/* Left: the round as sent, the fields the Chairman asked to change highlighted with the reason.
                  Right: the current plan. */}
              {active.fields.map((field) => {
                const before = originalView ? fieldValue(field, originalView, members, vendorMap) : '—';
                const after = liveView ? fieldValue(field, liveView, members, vendorMap) : 'Removed from the draft';
                const asked = requestsFor(field);
                const beforeRecords = originalView ? recordsOf(field, originalView, members, vendorMap) : null;
                const afterRecords = liveView ? recordsOf(field, liveView, members, vendorMap) : null;
                // With records, only a request on the whole list highlights the block; record requests highlight their row.
                const blockAsked = beforeRecords ? asked.filter((r) => !r.fieldName?.includes(':')) : asked;
                const recordAsk = (id: string) => asked.filter((r) => r.fieldName === `${field}:${id}`);
                return (
                  <div key={field} className="grid grid-cols-2 border-b border-[#F1F5F5]">
                    <div
                      className={cn(
                        'px-4 py-3',
                        blockAsked.length > 0 &&
                          (blockAsked.every((r) => r.clubResolvedAt) ? 'bg-[#F0FFF4] border-l-4 border-l-[#68D391]' : 'bg-[#FFFBEB] border-l-4 border-l-[#F6AD55]'),
                      )}
                    >
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">{FIELD_TITLE[field]}</p>
                      {beforeRecords ? (
                        beforeRecords.length ? (
                          <ul className="mt-1.5 space-y-1.5">
                            {beforeRecords.map((rec) => {
                              const ra = recordAsk(rec.id);
                              return (
                                <li
                                  key={rec.id}
                                  className={cn(
                                    'rounded-md border px-3 py-1.5 text-[13px] font-semibold text-text-primary',
                                    ra.length === 0
                                      ? 'border-[#EDF2F7] bg-white'
                                      : ra.every((r) => r.clubResolvedAt)
                                        ? 'border-[#9AE6B4] bg-[#F0FFF4]'
                                        : 'border-[#F6AD55] bg-[#FFFBEB]',
                                  )}
                                >
                                  {rec.text}
                                </li>
                              );
                            })}
                          </ul>
                        ) : (
                          <p className="mt-1 text-[13px] text-text-muted">{RECORD_EMPTY[field]}</p>
                        )
                      ) : (
                        <p className="mt-1 text-[13px] font-semibold text-text-primary whitespace-pre-line">{before}</p>
                      )}
                      {asked.map((r) => (
                        <div
                          key={r.id}
                          className={cn(
                            'mt-2 flex items-start justify-between gap-3 rounded-md border bg-white px-3 py-2',
                            r.clubResolvedAt ? 'border-[#9AE6B4]' : 'border-[#FBD38D]',
                          )}
                        >
                          <div className="min-w-0 text-[12px] text-[#744210]">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-[#B7791F]">
                              Reason{recordName(r.fieldName) ? ` · ${recordName(r.fieldName)}` : ''}
                            </p>
                            <p className="mt-0.5 whitespace-pre-wrap">{r.comment}</p>
                          </div>
                          <span className="flex shrink-0 flex-col items-end gap-1">
                            <ChatButton
                              count={chatCount(r.id)}
                              onClick={() => setChat({ item: r, title: `${FIELD_TITLE[field]}${recordName(r.fieldName) ? ` · ${recordName(r.fieldName)}` : ''}`, subtitle: original?.title })}
                            />
                            {isLatest && owner.isClubMember && <ResolveToggle item={r} />}
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className="px-4 py-3 border-l border-[#EDF2F7]">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">{FIELD_TITLE[field]}</p>
                      {editField?.field === field ? (
                        <div className="mt-1 flex items-center gap-2">
                          {field === 'description' ? (
                            <textarea
                              autoFocus
                              rows={3}
                              value={editField.value}
                              onChange={(e) => setEditField({ field, value: e.target.value })}
                              className="flex-1 rounded-md border border-[#103633] bg-white px-3 py-2 text-[13px] focus:outline-none resize-none"
                            />
                          ) : (
                            <input
                              autoFocus
                              type={field === 'expectedParticipants' ? 'number' : 'text'}
                              value={editField.value}
                              onChange={(e) => setEditField({ field, value: e.target.value })}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') commitField();
                                if (e.key === 'Escape') setEditField(null);
                              }}
                              className="flex-1 h-9 rounded-md border border-[#103633] bg-white px-3 text-[13px] focus:outline-none"
                            />
                          )}
                          <button type="button" onClick={() => setEditField(null)} className="p-1.5 rounded text-[#718096] hover:bg-[#EDF2F7]" title="Cancel">
                            <X size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={commitField}
                            disabled={saveEvent.isPending}
                            className="p-1.5 rounded bg-[#103633] text-white hover:bg-[#164844] disabled:bg-[#A0AEC0]"
                            title="Save"
                          >
                            <Check size={14} />
                          </button>
                        </div>
                      ) : (
                        <div className="mt-1 flex items-start justify-between gap-2 rounded-md border border-[#EDF2F7] bg-[#F7FAFA] px-3 py-2 text-[13px] whitespace-pre-line">
                          {afterRecords ? (
                            afterRecords.length ? (
                              <ul className="min-w-0 flex-1 space-y-1.5">
                                {afterRecords.map((rec) =>
                                  editRecord?.field === field && editRecord.id === rec.id ? (
                                    <li key={rec.id} className="flex flex-wrap items-center gap-1.5 rounded-md border border-[#103633] bg-white px-2 py-1.5">
                                      {field === 'agendaItems' && (
                                        <>
                                          <input type="time" value={editRecord.start} onChange={(e) => setEditRecord({ ...editRecord, start: e.target.value })} className={cn(RECORD_FIELD, 'w-[104px]')} />
                                          <span className="text-text-muted">–</span>
                                          <input type="time" value={editRecord.end} onChange={(e) => setEditRecord({ ...editRecord, end: e.target.value })} className={cn(RECORD_FIELD, 'w-[104px]')} />
                                        </>
                                      )}
                                      {field === 'assignments' && (
                                        <span className="text-[13px] font-semibold">{members.get(live.assignments.find((a) => a.id === rec.id)?.userId ?? '')?.name ?? 'Member'} —</span>
                                      )}
                                      {field === 'vendors' ? (
                                        <VendorSelect value={editRecord.title} onChange={(vendorId) => setEditRecord({ ...editRecord, title: vendorId })} className="min-w-[180px] flex-1" />
                                      ) : (
                                        <input
                                          autoFocus
                                          value={editRecord.title}
                                          placeholder={field === 'agendaItems' ? 'Title' : 'Responsibility'}
                                          onChange={(e) => setEditRecord({ ...editRecord, title: e.target.value })}
                                          onKeyDown={(e) => {
                                            if (e.key === 'Enter') commitRecord();
                                            if (e.key === 'Escape') setEditRecord(null);
                                          }}
                                          className={cn(RECORD_FIELD, 'min-w-[120px] flex-1')}
                                        />
                                      )}
                                      <button type="button" onClick={() => setEditRecord(null)} className="p-1.5 rounded text-[#718096] hover:bg-[#EDF2F7]" title="Cancel">
                                        <X size={14} />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={commitRecord}
                                        disabled={saveRecord.isPending}
                                        className="p-1.5 rounded bg-[#103633] text-white hover:bg-[#164844] disabled:bg-[#A0AEC0]"
                                        title="Save"
                                      >
                                        <Check size={14} />
                                      </button>
                                    </li>
                                  ) : (
                                    <li key={rec.id} className="group/rec flex items-center justify-between gap-2 rounded-md border border-[#EDF2F7] bg-white px-3 py-1.5">
                                      <span className="min-w-0">{rec.text}</span>
                                      {canEdit && (
                                        <button
                                          type="button"
                                          onClick={() => startRecordEdit(field, rec.id)}
                                          className="shrink-0 text-[#718096] hover:text-[#103633]"
                                          title={field === 'vendors' ? 'Change vendor for the items using it' : 'Edit'}
                                        >
                                          <Pencil size={13} />
                                        </button>
                                      )}
                                    </li>
                                  ),
                                )}
                              </ul>
                            ) : (
                              <span className="text-text-muted">{RECORD_EMPTY[field]}</span>
                            )
                          ) : (
                            <span>{after}</span>
                          )}
                          {canEdit && live.event && !afterRecords?.length && (
                            <button
                              type="button"
                              onClick={() => {
                                if (INLINE_FIELDS.includes(field)) {
                                  const raw = (live.event as unknown as Record<string, unknown>)[field];
                                  setEditField({ field, value: raw === null || raw === undefined ? '' : String(raw) });
                                } else if (editLink) navigate(editLink);
                              }}
                              className="shrink-0 text-[#718096] hover:text-[#103633]"
                              title={INLINE_FIELDS.includes(field) ? 'Edit' : 'Edit in the event editor'}
                            >
                              <Pencil size={13} />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              <div className="flex items-center justify-between px-4 py-3">
                <span className="text-[12px] text-text-muted">
                  Showing {active.fields.length}/{active.fields.length} fields in Section {activeIndex + 1}
                </span>
                {activeIndex < SECTIONS.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setSection(SECTIONS[activeIndex + 1].key)}
                    className="flex items-center gap-1.5 px-4 py-2 text-[12px] font-bold text-white bg-[#103633] rounded-md hover:bg-[#164844]"
                  >
                    Next: {activeIndex + 2}. {SECTIONS[activeIndex + 1].title} <ArrowRight size={13} />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setTab('items')}
                    className="flex items-center gap-1.5 px-4 py-2 text-[12px] font-bold text-white bg-[#103633] rounded-md hover:bg-[#164844]"
                  >
                    Next: Event Items <ArrowRight size={13} />
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="p-4 pb-40 grid grid-cols-2 gap-4 items-start bg-[#F6FAFA] rounded-b-lg">
              <section className="flex min-w-0 flex-col gap-3">
                <h3 className="flex items-center gap-2 text-[13px] font-bold text-text-primary">
                  Original Information
                </h3>
                <WorkbenchItems
                  mode="original"
                  items={originalView?.items ?? []}
                  categoryOrder={(snapshot.categories as Array<ItemCategory & { eventId?: string }>).filter((c) => c.eventId === eventId).map((c) => c.id)}
                  categories={categoryName}
                  vendors={vendorMap}
                  participants={original?.expectedParticipants ?? 0}
                  requests={itemRequests}
                  canResolve={isLatest && owner.isClubMember}
                  chatCount={chatCount}
                  onChat={(r, itemName) => setChat({ item: r, title: `${itemName} · ${fieldLabel(r.fieldName)}`, subtitle: original?.title })}
                />
              </section>
              <section className="flex min-w-0 flex-col gap-3">
                <h3 className="flex items-center gap-2 text-[13px] font-bold text-text-primary">
                  New Proposal
                </h3>
                {live.event ? (
                  <WorkbenchItems
                    mode="current"
                    items={(liveView?.items ?? []).map((i) => ({ ...i, lineTotal: lineTotals.get(i.id) ?? 0 }))}
                    categoryOrder={live.categories.map((c) => c.id)}
                    categories={categoryName}
                    vendors={vendorMap}
                    participants={live.event.expectedParticipants}
                    editable={canEdit}
                  />
                ) : (
                  <p className="py-8 text-center text-[13px] text-[#C53030]">This event was removed from the plan.</p>
                )}
              </section>
            </div>
          )}
        </div>
      ))}

      {chat && <ReviewChatModal submissionId={s.id} reviewItem={chat.item} title={chat.title} subtitle={chat.subtitle} canWrite={isLatest} onClose={() => setChat(null)} />}
    </div>
  );
}

