import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { ArrowRight, ChevronRight, ClipboardList, FileClock, Package, Pencil } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatVnd } from '@/utils/format';
import { CommentThread, fieldLabel, useReviewItems, useSubmission } from '@/features/budget-review';
import type { AgendaItem, Assignment, ClubMember, Item, ItemCategory, Occurrence, PlanEvent, ReviewItem, Vendor } from '@/types/planning';
import { useEventEditorData } from '../hooks/useEventEditor';
import { useCurrentPlan } from '../hooks/useCurrentPlan';
import { frequencyLabel } from '../utils/buildSetupPlan';

type SectionKey = 'basic' | 'recurrence' | 'agenda' | 'contributors' | 'vendors';
const SECTIONS: Array<{ key: SectionKey; title: string; fields: string[] }> = [
  { key: 'basic', title: 'Basic Info', fields: ['title', 'description', 'location', 'expectedParticipants'] },
  { key: 'recurrence', title: 'Recurrence & Sessions', fields: ['schedule', 'startTime'] },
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
      return `${frequencyLabel(e.frequency, e.recurrenceRule)} · ${e.startDate === e.endDate ? e.startDate : `${e.startDate} → ${e.endDate}`} · ${planned(v.occurrences).length} sessions`;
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
    case 'vendors': {
      const ids = [...new Set(v.items.map((i) => i.vendorId).filter((x): x is string => Boolean(x)))];
      return ids.length ? ids.map((id) => vendors.get(id)?.name ?? 'Vendor').join(', ') : 'No vendor';
    }
    default:
      return '—';
  }
}

const FIELD_TITLE: Record<string, string> = {
  title: 'Event title',
  description: 'Event description',
  location: 'Venue location',
  expectedParticipants: 'Attendance scale',
  schedule: 'Recurrence & dates',
  startTime: 'Session time',
  agendaItems: 'Agenda timeline',
  assignments: 'Contributors',
  vendors: 'Vendors used',
};

function ChairmanNote({ request }: { request: ReviewItem }) {
  return (
    <div className="mt-2 rounded-md border border-[#FBD38D] bg-[#FFFAF0] px-3 py-2 text-[12px] text-[#744210]">
      <strong>Chairman note:</strong> &ldquo;{request.comment}&rdquo;
    </div>
  );
}

/** Plan Revision Workbench: the round's snapshot (left) against the current draft (right), event by event. */
export function RevisionWorkbench({ submissionId }: { submissionId: string }) {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const current = useCurrentPlan();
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
  const eventId = params.get('event') ?? events[0]?.id;
  const original = snapshot?.events.find((e) => e.id === eventId);
  const live = useEventEditorData(eventId);
  const [tab, setTab] = useState<'info' | 'items'>('info');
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
    ? { event: original, occurrences: original.occurrences, agenda: original.agendaItems, assignments: original.assignments, items: original.items }
    : null;
  const liveSessions = planned(live.occurrences).map((o) => o.id);
  const liveView: EventView | null = live.event
    ? {
        event: live.event,
        occurrences: live.occurrences,
        agenda: live.agenda,
        assignments: live.assignments,
        items: live.items.map((i) => ({ ...i, sessionCount: live.selections.filter((x) => x.itemId === i.id && liveSessions.includes(x.occurrenceId)).length })),
      }
    : null;

  const eventRequests = requests.filter((r) => r.targetType === 'EVENT' && r.targetId === eventId);
  const requestFor = (field: string) => eventRequests.find((r) => r.fieldName === field || (r.fieldName === null && field === 'title'));
  const itemIds = new Set([...(original?.items ?? []).map((i) => i.id), ...live.items.map((i) => i.id)]);
  const itemRequests = requests.filter((r) => r.targetType === 'ITEM' && itemIds.has(r.targetId));
  const sectionNeedsFix = (k: SectionKey) => SECTIONS.find((x) => x.key === k)!.fields.some((f) => requestFor(f));
  const active = SECTIONS.find((x) => x.key === section)!;
  const activeIndex = SECTIONS.indexOf(active);
  const canEdit = current.canEdit && Boolean(live.event);
  const editLink = live.event ? `/planning/events/${live.event.id}/edit` : null;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <nav className="flex items-center gap-1.5 text-[12px] text-text-muted flex-wrap">
          <Link to="/planning/budget" className="hover:text-[#103633] hover:underline">
            Budget Planning
          </Link>
          <ChevronRight size={12} className="opacity-60" />
          <Link to="/planning/feedback" className="hover:text-[#103633] hover:underline">
            Budget Adjustment
          </Link>
          <ChevronRight size={12} className="opacity-60" />
          <span>Round #{s.sequenceNo}</span>
          <ChevronRight size={12} className="opacity-60" />
          <span className="font-mono font-semibold text-text-primary">Plan Revision Workbench</span>
        </nav>
        <div className="flex items-center justify-between gap-3 mt-1.5 flex-wrap">
          <h1 className="text-[22px] font-bold tracking-tight text-text-primary">
            Plan Revision Workbench {original ? `— ${original.title}` : ''}
          </h1>
          <div className="flex items-center gap-2">
            <select
              value={eventId ?? ''}
              onChange={(e) => setParams({ event: e.target.value }, { replace: true })}
              className="rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-[13px] font-semibold focus:outline-none focus:border-[#103633]"
            >
              {events.map((e) => {
                const n = requests.filter((r) => r.targetId === e.id || e.items.some((i) => i.id === r.targetId)).length;
                return (
                  <option key={e.id} value={e.id}>
                    {e.title}
                    {n ? ` (${n} to fix)` : ''}
                  </option>
                );
              })}
            </select>
            {canEdit && editLink && (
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

      {events.length === 0 ? (
        <div className="bg-white rounded-lg border border-[#EDF2F7] py-12 text-center text-[13px] text-text-muted">This round has no event.</div>
      ) : (
        <div className="bg-white rounded-lg border border-[#EDF2F7] shadow-sm overflow-hidden">
          {/* Tabs */}
          <div className="flex items-center gap-6 px-4 border-b border-[#EDF2F7]">
            <button
              type="button"
              onClick={() => setTab('info')}
              className={cn('flex items-center gap-2 py-3 text-[13px] font-bold border-b-2 -mb-px', tab === 'info' ? 'border-[#103633] text-[#103633]' : 'border-transparent text-text-muted')}
            >
              <ClipboardList size={15} /> Event Info
              <span className="rounded bg-[#EDF2F7] px-1.5 text-[10px] font-bold text-text-muted">5 sub-sections</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('items')}
              className={cn('flex items-center gap-2 py-3 text-[13px] font-bold border-b-2 -mb-px', tab === 'items' ? 'border-[#103633] text-[#103633]' : 'border-transparent text-text-muted')}
            >
              <Package size={15} /> Event Items
              {itemRequests.length > 0 && (
                <span className="rounded border border-[#F6E05E] bg-[#FFFAEB] px-1.5 text-[10px] font-bold text-[#B7791F]">{itemRequests.length} need review</span>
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
                    <FileClock size={15} /> Original Information
                  </span>
                  <span className="text-[11px] font-mono text-text-muted">Round {s.sequenceNo} snapshot</span>
                </div>
                <div className="flex items-center justify-between px-4 py-3 bg-[#F0FFF4] border-l border-[#EDF2F7]">
                  <span className="flex items-center gap-2 text-[14px] font-bold text-text-primary">
                    <Pencil size={14} /> Revised Proposal (Draft)
                  </span>
                  <span className="text-[11px] font-mono text-[#276749]">Current plan</span>
                </div>
              </div>

              <div className="px-4 py-3 border-b border-[#EDF2F7] text-[13px] font-bold text-text-primary">
                Section {activeIndex + 1}: {active.title}
              </div>

              {active.fields.map((field) => {
                const before = originalView ? fieldValue(field, originalView, members, vendorMap) : '—';
                const after = liveView ? fieldValue(field, liveView, members, vendorMap) : 'Removed from the draft';
                const request = requestFor(field);
                const revised = before !== after;
                return (
                  <div key={field} className="grid grid-cols-2 border-b border-[#F1F5F5]">
                    <div className={cn('px-4 py-3', request && 'bg-[#FFFDF5]')}>
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">{FIELD_TITLE[field]} (original)</p>
                        {request ? (
                          <span className="rounded border border-[#F6AD55] bg-[#FEEBC8] px-1.5 py-px text-[9px] font-bold uppercase text-[#9C4221]">Chairman change request</span>
                        ) : (
                          <span className="rounded border border-[#E2E8F0] bg-[#F7FAFA] px-1.5 py-px text-[9px] font-bold uppercase text-text-muted">Kept original</span>
                        )}
                      </div>
                      <p className="mt-1 text-[13px] font-semibold text-text-primary whitespace-pre-line">{before}</p>
                      {request && <ChairmanNote request={request} />}
                    </div>
                    <div className="px-4 py-3 border-l border-[#EDF2F7]">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">{FIELD_TITLE[field]} (revised)</p>
                        <span
                          className={cn(
                            'text-[10px] font-bold',
                            revised ? 'rounded border border-[#9AE6B4] bg-[#F0FFF4] px-1.5 py-px uppercase text-[#276749]' : 'text-text-muted',
                          )}
                        >
                          {revised ? 'Revised' : 'Matches original'}
                        </span>
                      </div>
                      <div
                        className={cn(
                          'mt-1 flex items-start justify-between gap-2 rounded-md border px-3 py-2 text-[13px] whitespace-pre-line',
                          request && !revised ? 'border-[#F6AD55] bg-white' : revised ? 'border-[#9AE6B4] bg-white' : 'border-[#EDF2F7] bg-[#F7FAFA] text-text-secondary',
                        )}
                      >
                        <span>{after}</span>
                        {canEdit && editLink && (
                          <button type="button" onClick={() => navigate(editLink)} className="shrink-0 text-[#718096] hover:text-[#103633]" title="Edit in the event editor">
                            <Pencil size={13} />
                          </button>
                        )}
                      </div>
                      {request && !revised && <p className="mt-1 text-[11px] text-[#C05621]">Not fixed yet.</p>}
                      {request && (
                        <div className="mt-2">
                          <CommentThread submissionId={s.id} reviewItem={request} compact />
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
            <ItemsCompare
              submissionId={s.id}
              before={originalView?.items ?? []}
              after={liveView?.items ?? []}
              requests={itemRequests}
              vendors={vendorMap}
              categories={categoryName}
              participantsBefore={original?.expectedParticipants ?? 0}
              participantsAfter={live.event?.expectedParticipants ?? 0}
            />
          )}
        </div>
      )}
    </div>
  );
}

function ItemsCompare({
  submissionId,
  before,
  after,
  requests,
  vendors,
  categories,
  participantsBefore,
  participantsAfter,
}: {
  submissionId: string;
  before: EventView['items'];
  after: EventView['items'];
  requests: ReviewItem[];
  vendors: Map<string, Vendor>;
  categories: Map<string, string>;
  participantsBefore: number;
  participantsAfter: number;
}) {
  const ids = [...new Set([...before.map((i) => i.id), ...after.map((i) => i.id)])];
  const line = (i: EventView['items'][number] | undefined, participants: number) => {
    if (!i) return null;
    const qty = i.quantityMode === 'PER_PARTICIPANT' ? Number(i.quantity) * participants : Number(i.quantity);
    return {
      text: `${formatVnd(i.unitPrice)} × ${qty} × ${i.sessionCount} sessions`,
      total: Number(i.unitPrice) * qty * i.sessionCount,
      meta: [categories.get(i.categoryId), i.vendorId ? vendors.get(i.vendorId)?.name : null].filter(Boolean).join(' · '),
    };
  };
  return (
    <div>
      <div className="grid grid-cols-2 border-b border-[#EDF2F7]">
        <div className="px-4 py-3 bg-[#F7FAFA] text-[14px] font-bold">Original items</div>
        <div className="px-4 py-3 bg-[#F0FFF4] border-l border-[#EDF2F7] text-[14px] font-bold">Revised items (Draft)</div>
      </div>
      {ids.map((id) => {
        const b = before.find((i) => i.id === id);
        const a = after.find((i) => i.id === id);
        const lb = line(b, participantsBefore);
        const la = line(a, participantsAfter);
        const own = requests.filter((r) => r.targetId === id);
        const revised = !b || !a || lb!.text !== la!.text || b.name !== a.name || lb!.meta !== la!.meta;
        return (
          <div key={id} className="grid grid-cols-2 border-b border-[#F1F5F5]">
            <div className={cn('px-4 py-3', own.length > 0 && 'bg-[#FFFDF5]')}>
              {b ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[13px] font-bold text-text-primary">{b.name}</p>
                    {own.length > 0 ? (
                      <span className="rounded border border-[#F6AD55] bg-[#FEEBC8] px-1.5 py-px text-[9px] font-bold uppercase text-[#9C4221]">Chairman change request</span>
                    ) : (
                      <span className="rounded border border-[#E2E8F0] bg-[#F7FAFA] px-1.5 py-px text-[9px] font-bold uppercase text-text-muted">Kept original</span>
                    )}
                  </div>
                  <p className="text-[11px] text-text-muted">{lb!.meta}</p>
                  <p className="mt-1 font-mono text-[12px]">
                    {lb!.text} = <strong>{formatVnd(lb!.total)} ₫</strong>
                  </p>
                  {own.map((r) => (
                    <div key={r.id} className="mt-2 rounded-md border border-[#FBD38D] bg-[#FFFAF0] px-3 py-2 text-[12px] text-[#744210]">
                      <strong>{fieldLabel(r.fieldName)}:</strong> &ldquo;{r.comment}&rdquo;
                    </div>
                  ))}
                </>
              ) : (
                <p className="text-[12px] text-text-muted italic">Not in this round</p>
              )}
            </div>
            <div className="px-4 py-3 border-l border-[#EDF2F7]">
              {a ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[13px] font-bold text-text-primary">{a.name}</p>
                    <span className={cn('text-[10px] font-bold', revised ? 'rounded border border-[#9AE6B4] bg-[#F0FFF4] px-1.5 py-px uppercase text-[#276749]' : 'text-text-muted')}>
                      {!b ? 'New' : revised ? 'Revised' : 'Matches original'}
                    </span>
                  </div>
                  <p className="text-[11px] text-text-muted">{la!.meta}</p>
                  <p className="mt-1 font-mono text-[12px]">
                    {la!.text} = <strong>{formatVnd(la!.total)} ₫</strong>
                  </p>
                </>
              ) : (
                <p className="text-[12px] text-[#C53030] italic">Removed from the draft</p>
              )}
              {own.map((r) => (
                <div key={r.id} className="mt-2">
                  <CommentThread submissionId={submissionId} reviewItem={r} compact />
                </div>
              ))}
            </div>
          </div>
        );
      })}
      {ids.length === 0 && <p className="py-10 text-center text-[13px] text-text-muted">No budget item.</p>}
    </div>
  );
}
