import { useState } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Check,
  ClipboardCheck,
  ListChecks,
  ListTodo,
  Package,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { ReqField } from './EventBudgetReview';
import { cn } from '@/lib/utils';
import { useReviewPlan } from '../hooks/useReviewPlans';
import { FIELD_LABELS, REVIEWABLE_FIELDS } from '@/types/planning';
import { annualTotal, formatVnd, percent, planStats, SECTION_KEYS } from '../utils/review';
import type { ReviewAnnualItem, ReviewPlan } from '../types';
import {
  Breadcrumbs,
  CommentCount,
  CommentsDialog,
  ConfirmDialog,
  DecisionBadge,
  Modal,
  ProgressBar,
  QueueStatusBadge,
  RequestChangeDialog,
} from './ReviewParts';

type Tab = 'events' | 'annual';
type Stats = ReturnType<typeof planStats>;

// ─── Checklist ────────────────────────────────────────────────────────────────

function ChecklistModal({
  stats,
  plan,
  onClose,
  onReviewEvent,
  onReviewAnnual,
}: {
  stats: Stats;
  plan: ReviewPlan;
  onClose: () => void;
  onReviewEvent: (eventId: string) => void;
  onReviewAnnual: () => void;
}) {
  const pendingEvents = stats.events.filter((e) => e.decision !== 'APPROVED');
  const pendingAnnual = plan.annualPurchases.filter((a) => a.decision !== 'APPROVED');
  const firstPending = pendingEvents[0];

  return (
    <Modal
      title="Audit & Approval Checklist Guide"
      icon={<ListChecks size={16} />}
      tone="dark"
      width="max-w-xl"
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className="px-4 py-2 text-[12px] font-medium text-[#4A5568] border border-[#E2E8F0] rounded-md bg-white hover:bg-[#F7FAFA]">
            Close Checklist
          </button>
          <span className="flex-1" />
          {pendingAnnual.length > 0 && (
            <button type="button" onClick={onReviewAnnual} className="flex items-center gap-1.5 px-4 py-2 text-[12px] font-bold text-white bg-[#103633] rounded-md hover:bg-[#164844]">
              <Package size={13} />
              Go to Equipment Review
            </button>
          )}
        </>
      }
    >
      <div className="p-4 flex flex-col gap-3 bg-[#F7FAFA]">
        {/* Track 1 */}
        <div className="rounded-lg border border-[#EDF2F7] bg-white">
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#EDF2F7]">
            <span className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-text-secondary">
              <span className={cn('size-2 rounded-full', pendingEvents.length ? 'bg-[#D69E2E]' : 'bg-[#38A169]')} />
              Track 1: Event track
            </span>
            {pendingEvents.length === 0 && <DecisionBadge decision="APPROVED" label="All events approved" />}
          </div>
          {pendingEvents.length === 0 ? (
            <p className="px-4 py-4 text-[12px] text-text-muted">Every event of this plan is approved.</p>
          ) : (
            pendingEvents.map((e) => {
              const p = percent(e.itemsApproved, e.itemCount);
              return (
                <div key={e.event.id} className="px-4 py-3 border-b border-[#F1F5F5] last:border-b-0">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-[14px] font-bold text-text-primary">{e.event.title}</p>
                      <DecisionBadge decision={e.decision} />
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-[10px] text-text-muted">Estimated budget</p>
                      <p className="tabular-nums text-[15px] font-bold text-text-primary">{formatVnd(e.total)}₫</p>
                    </div>
                  </div>
                  <div className="mt-2 rounded-md border border-[#EDF2F7] bg-[#FAFCFC] px-3 py-2">
                    <div className="flex items-center justify-between text-[11px] text-text-muted mb-1.5">
                      <span>Line item approval progress</span>
                      <span className="font-mono">
                        {e.itemsApproved}/{e.itemCount} items approved ({p}%)
                      </span>
                    </div>
                    <ProgressBar value={p} />
                  </div>
                  <div className="flex justify-end mt-2">
                    <button type="button" onClick={() => onReviewEvent(e.event.id)} className="flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-bold text-white bg-[#103633] rounded-md hover:bg-[#164844]">
                      Review Event <ArrowRight size={13} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Track 2 */}
        <div className="rounded-lg border border-[#EDF2F7] bg-white">
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#EDF2F7]">
            <span className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-text-secondary">
              <span className={cn('size-2 rounded-full', pendingAnnual.length ? 'bg-[#E53E3E]' : 'bg-[#38A169]')} />
              Track 2: Annual purchases
            </span>
            {pendingAnnual.length > 0 ? (
              <span className="px-2 py-0.5 rounded border border-[#FEB2B2] text-[10px] font-bold uppercase text-[#C53030]">
                {pendingAnnual.length} pending review
              </span>
            ) : (
              <DecisionBadge decision="APPROVED" label="All approved" />
            )}
          </div>
          <div className="px-4 py-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[14px] font-bold text-text-primary">Annual Purchases (Club Equipment)</p>
                <p className="text-[11px] text-text-muted mt-0.5">
                  {pendingAnnual.length
                    ? `${pendingAnnual.length} items pending audit (${pendingAnnual.map((a) => a.name).join(', ')})`
                    : 'Nothing left to audit'}
                </p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-[10px] text-text-muted">Estimated budget</p>
                <p className="tabular-nums text-[15px] font-bold text-text-primary">{formatVnd(stats.annualTotal)}₫</p>
              </div>
            </div>
            <div className="mt-2 rounded-md border border-[#EDF2F7] bg-[#FAFCFC] px-3 py-2">
              <div className="flex items-center justify-between text-[11px] text-text-muted mb-1.5">
                <span>Line item approval progress</span>
                <span className="font-mono">
                  {stats.annualApproved}/{plan.annualPurchases.length} items approved (
                  {percent(stats.annualApproved, plan.annualPurchases.length)}%)
                </span>
              </div>
              <ProgressBar value={percent(stats.annualApproved, plan.annualPurchases.length)} />
            </div>
            {pendingAnnual.length > 0 && (
              <div className="flex justify-end mt-2">
                <button type="button" onClick={onReviewAnnual} className="flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-bold text-white bg-[#103633] rounded-md hover:bg-[#164844]">
                  Review Equipment <ArrowRight size={13} />
                </button>
              </div>
            )}
          </div>
        </div>

        {firstPending && (
          <p className="text-[11px] text-text-muted px-1">
            Tip: start with <strong>{firstPending.event.title}</strong>, then the equipment list. Approve the whole plan
            once both tracks are green.
          </p>
        )}
      </div>
    </Modal>
  );
}

// ─── Events tab ───────────────────────────────────────────────────────────────

function EventsTab({
  stats,
  onReviewEvent,
  onApproveEvent,
  onUndoEvent,
  busy = false,
}: {
  /** set while the Chairman can decide: takes back an event's approval */
  onUndoEvent?: (id: string) => void;
  stats: Stats;
  onReviewEvent: (id: string) => void;
  /** set while the Chairman can decide: approves an event that has no change request */
  onApproveEvent?: (id: string) => void;
  busy?: boolean;
}) {
  const [showApproved, setShowApproved] = useState(true);
  const pending = stats.events.filter((e) => e.decision === 'PENDING');
  const changes = stats.events.filter((e) => e.decision === 'CHANGE_REQUESTED');
  const approved = stats.events.filter((e) => e.decision === 'APPROVED');
  const approvedTotal = approved.reduce((s, e) => s + e.total, 0);

  const actionCard = (e: Stats['events'][number], tone: 'pending' | 'change') => {
    const p = percent(e.itemsApproved, e.itemCount);
    return (
      <div
        key={e.event.id}
        className={cn(
          'flex items-center justify-between gap-4 rounded-md border px-4 py-3 bg-white',
          tone === 'pending' ? 'border-l-4 border-l-[#D69E2E] border-[#F6E05E]/60' : 'border-l-4 border-l-[#E53E3E] border-[#FEB2B2]/60',
        )}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-[15px] font-bold text-text-primary">{e.event.title}</p>
            <DecisionBadge decision={e.decision} />
            <span className="font-mono text-[11px] text-text-muted">{e.event.code}</span>
          </div>
          <div className="flex items-center gap-3 mt-1.5 text-[12px] text-text-muted flex-wrap">
            <span>{e.itemCount} items</span>
            <span>•</span>
            <span className="flex items-center gap-2">
              {e.itemsApproved}/{e.itemCount} items approved
              <ProgressBar value={p} className="w-24" />
              <span className="font-mono">({p}%)</span>
            </span>
            <span>•</span>
            <span>
              {e.sectionsApproved}/{SECTION_KEYS.length} info sections approved
            </span>
          </div>
        </div>
        <div className="flex items-center gap-4 shrink-0">
          <div className="text-right">
            <p className="text-[10px] text-text-muted">Estimated budget</p>
            <p className="tabular-nums text-[16px] font-bold text-text-primary">{formatVnd(e.total)}₫</p>
          </div>
          {tone === 'pending' && onApproveEvent && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onApproveEvent(e.event.id)}
              className="flex items-center gap-1.5 px-3.5 py-2 text-[12px] font-bold text-[#276749] bg-white border border-[#68D391] rounded-md hover:bg-[#F0FFF4] disabled:opacity-50"
            >
              <Check size={13} /> Approve
            </button>
          )}
          <button type="button" onClick={() => onReviewEvent(e.event.id)} className="flex items-center gap-1.5 px-3.5 py-2 text-[12px] font-bold text-white bg-[#103633] rounded-md hover:bg-[#164844]">
            Review Event <ArrowRight size={13} />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="bg-white rounded-lg border border-[#EDF2F7] shadow-sm overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 bg-[#F7FAFA] border-b border-[#EDF2F7]">
        <span className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-text-secondary">
          <CalendarDays size={14} />
          Events ({stats.events.length} events)
        </span>
        <span className="text-[12px] text-text-muted">
          Total estimated: <span className="tabular-nums font-bold text-text-primary">{formatVnd(stats.eventsTotal)}₫</span>
        </span>
      </div>

      <div className="p-4 flex flex-col gap-4">
        {pending.length > 0 && (
          <div className="rounded-lg border border-[#F6E05E]/70 bg-[#FFFDF2] p-3 flex flex-col gap-2">
            {pending.map((e) => actionCard(e, 'pending'))}
          </div>
        )}

        {changes.length > 0 && (
          <div className="rounded-lg border border-[#FEB2B2]/70 bg-[#FFF8F8] p-3 flex flex-col gap-2">
            <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#C53030] px-1">
              <AlertTriangle size={13} />
              Change requested ({changes.length})
            </p>
            {changes.map((e) => actionCard(e, 'change'))}
          </div>
        )}

        {approved.length > 0 && (
          <div className="rounded-lg border border-[#EDF2F7] overflow-hidden">
            <button
              type="button"
              onClick={() => setShowApproved((v) => !v)}
              className="w-full flex items-center justify-between px-4 py-2.5 bg-[#F7FAFA] text-left"
            >
              <span className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-text-secondary">
                <CheckCircle2 size={14} className="text-[#38A169]" />
                Approved ({approved.length} events)
                <span className="px-1.5 py-0.5 rounded border border-[#9AE6B4] bg-[#F0FFF4] font-mono text-[10px] text-[#276749] normal-case">
                  {formatVnd(approvedTotal)}₫
                </span>
              </span>
              <span className="flex items-center gap-1 text-[12px] text-text-muted">
                {showApproved ? 'Collapse' : 'Expand'}
                <ChevronDown size={14} className={cn('transition-transform', showApproved && 'rotate-180')} />
              </span>
            </button>
            {showApproved && (
              <div>
                <div className="grid grid-cols-[1fr_110px_160px_110px_200px] gap-3 px-4 py-2 border-y border-[#EDF2F7] text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                  <span>Event name</span>
                  <span>Items</span>
                  <span className="text-right">Estimated budget</span>
                  <span className="text-center">Status</span>
                  <span className="text-right">Action</span>
                </div>
                {approved.map((e) => (
                  <div key={e.event.id} className="grid grid-cols-[1fr_110px_160px_110px_200px] gap-3 px-4 py-2.5 border-b border-[#F1F5F5] last:border-b-0 items-center text-[13px]">
                    <span className="flex items-center gap-2 text-text-primary">
                      <span className="size-1.5 rounded-full bg-[#A0AEC0]" />
                      {e.event.title}
                    </span>
                    <span className="font-mono text-[12px] text-text-secondary">{e.itemCount} items</span>
                    <span className="text-right tabular-nums text-text-primary">{formatVnd(e.total)}₫</span>
                    <span className="text-center">
                      <DecisionBadge decision="APPROVED" />
                    </span>
                    <span className="flex items-center justify-end gap-1.5">
                      {onUndoEvent && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => onUndoEvent(e.event.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#4A5568] border border-[#E2E8F0] rounded-md hover:bg-[#F7FAFA] disabled:opacity-50"
                        >
                          <RotateCcw size={12} /> Undo
                        </button>
                      )}
                      <button type="button" onClick={() => onReviewEvent(e.event.id)} className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold border border-[#E2E8F0] rounded-md hover:bg-[#F7FAFA]">
                        Review Event <ArrowRight size={12} />
                      </button>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {stats.events.length === 0 && <p className="py-8 text-center text-[13px] text-text-muted">This plan has no events.</p>}
      </div>
    </div>
  );
}

// ─── Annual purchases tab ─────────────────────────────────────────────────────

function AnnualTab({
  items,
  total,
  locked,
  onApprove,
  onRequestField,
  onCancelRequest,
  onUndo,
  onComments,
}: {
  items: ReviewAnnualItem[];
  total: number;
  locked: boolean;
  onApprove: (item: ReviewAnnualItem) => void;
  /** hover a value -> ask the club to change that field */
  onRequestField: (item: ReviewAnnualItem, field: string, label: string) => void;
  onCancelRequest: (reviewItemId: string) => void;
  onUndo: (item: ReviewAnnualItem) => void;
  onComments: (item: ReviewAnnualItem) => void;
}) {
  const GRID = 'grid-cols-[minmax(160px,1.6fr)_minmax(130px,1fr)_64px_110px_130px_90px_130px]';
  return (
    <div className="bg-white rounded-lg border border-[#EDF2F7] shadow-sm">
      <div className="flex items-center justify-between px-4 py-3 bg-[#F7FAFA] border-b border-[#EDF2F7] rounded-t-lg">
        <span className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-text-secondary">
          <Package size={14} />
          Club equipment ({items.length} items)
        </span>
        <span className="text-[12px] text-text-muted">
          Total estimated: <span className="tabular-nums font-bold text-text-primary">{formatVnd(total)}₫</span>
        </span>
      </div>
      <div className={`grid ${GRID} gap-3 px-4 py-2.5 border-b border-[#EDF2F7] text-[10px] font-semibold uppercase tracking-wider text-text-muted`}>
        <span>Budget item</span>
        <span>Vendor</span>
        <span className="text-center">Qty</span>
        <span className="text-right">Unit price</span>
        <span className="text-right">Total (VND)</span>
        <span className="text-center">Comments</span>
        <span className="text-right">Chairman action</span>
      </div>
      {items.map((item) => {
        const req = (field: string) => item.requests.find((r) => r.field === field || (field === 'name' && r.field === null));
        const f = (field: string, label: string, className: string, children: React.ReactNode) => (
          <ReqField
            request={req(field)}
            canRequest={!locked}
            onRequest={() => onRequestField(item, field, label)}
            onCancel={onCancelRequest}
            className={className}
          >
            {children}
          </ReqField>
        );
        return (
          <div
            key={item.id}
            className={cn(
              `grid ${GRID} gap-3 px-4 py-3 border-b border-[#F1F5F5] last:border-b-0 items-center text-[13px]`,
              item.decision === 'CHANGE_REQUESTED' && 'bg-[#FFF8F8]',
            )}
          >
            <div className="min-w-0 flex flex-col gap-0.5">
              {f(
                'name',
                'Title',
                '',
                <p className="flex items-center gap-1.5 font-bold text-text-primary truncate">
                  {item.name}
                  {item.change && (
                    <span className="rounded border border-[#90CDF4] bg-[#EBF8FF] px-1.5 py-px text-[9px] font-bold uppercase text-[#2B6CB0]">
                      {item.change === 'ADDED' ? 'New' : 'Changed'}
                    </span>
                  )}
                </p>,
              )}
              {f('description', 'Description', 'text-[11px] text-text-muted', <span className="block truncate">{item.description || '—'}</span>)}
            </div>
            {f('vendorId', 'Vendor', 'text-[12px] text-text-secondary', <span className="block truncate" title={item.vendor}>{item.vendor ?? '—'}</span>)}
            {f('quantity', 'Quantity', 'text-center font-mono', item.quantity)}
            {f('unitPrice', 'Unit price', 'text-right tabular-nums', formatVnd(item.unitPrice))}
            <span className="text-right tabular-nums font-semibold">{formatVnd(annualTotal(item))}</span>
            <span className="text-center">
              <CommentCount count={item.comments.length} onClick={() => onComments(item)} />
            </span>
            <span className="flex items-center justify-end gap-2">
              {locked ? (
                <span className="text-[11px] text-text-muted">Review closed</span>
              ) : item.decision === 'PENDING' ? (
                <button type="button" onClick={() => onApprove(item)} className="flex items-center gap-1 px-3 py-1.5 text-[11px] font-bold text-white bg-[#103633] rounded-md hover:bg-[#164844]">
                  <Check size={12} /> Approve
                </button>
              ) : (
                <button type="button" onClick={() => onUndo(item)} className="flex items-center gap-1 px-3 py-1.5 text-[11px] font-semibold border border-[#E2E8F0] rounded-md hover:bg-[#F7FAFA]">
                  <RotateCcw size={12} /> Undo
                </button>
              )}
            </span>
          </div>
        );
      })}
      {items.length === 0 && <p className="py-8 text-center text-[13px] text-text-muted">No annual purchase in this plan.</p>}
    </div>
  );
}

// ─── Plan review ──────────────────────────────────────────────────────────────

export function PlanReviewView({ planId }: { planId: string }) {
  const navigate = useNavigate();
  const { entry, store, isLoading } = useReviewPlan(planId);
  const [tab, setTab] = useState<Tab>('events');
  const [showChecklist, setShowChecklist] = useState(false);
  const [confirm, setConfirm] = useState<'approve' | 'reject' | 'send' | null>(null);
  const [changeFor, setChangeFor] = useState<{ item: ReviewAnnualItem; field: string; label: string } | null>(null);
  const [commentsFor, setCommentsFor] = useState<ReviewAnnualItem | null>(null);
  const [note, setNote] = useState('');

  if (isLoading) return <p className="py-16 text-center text-[13px] text-text-muted">Loading…</p>;
  if (!entry) {
    return <p className="py-16 text-center text-[13px] text-text-muted">This submission does not exist.</p>;
  }

  const { plan, stats, status } = entry;
  const locked = entry.locked;
  const progress = percent(stats.unitsApproved, stats.units);
  const reviewEvent = (eventId: string) => navigate(`/approval-queue/${plan.id}/events/${eventId}`);
  const typeLabel = plan.submitType === 'ORIGIN' ? 'First submission' : plan.submitType === 'RESUBMIT' ? 'Resubmission' : 'Adjustment request';
  const finish = (message: string) => () => {
    setConfirm(null);
    setNote('');
    toast.success(message);
    navigate('/approval-queue');
  };

  return (
    <div className="flex flex-col gap-4">
      <Breadcrumbs items={[{ label: 'Budget Review' }, { label: 'Approval Queue', to: '/approval-queue' }, { label: plan.code }]} />

      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <span className={cn('size-2.5 rounded-full', locked ? 'bg-[#38A169]' : 'bg-[#E53E3E]')} />
          <h1 className="text-[22px] font-bold tracking-tight text-text-primary">{plan.club.name}</h1>
          <QueueStatusBadge status={status} />
          <span className="text-[12px] text-text-muted">
            <span className="font-mono">{plan.code}</span> · FY{plan.fiscalYear} · Round #{plan.versionNo} · {typeLabel}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={locked}
            onClick={() => setConfirm('reject')}
            className="flex items-center gap-1.5 px-3.5 py-2 text-[12px] font-semibold rounded-md border border-[#FEB2B2] bg-[#FFF5F5] text-[#C53030] hover:bg-[#FED7D7] disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <XCircle size={14} /> Reject Entire Plan
          </button>
          <button
            type="button"
            disabled={locked || stats.changeRequests === 0}
            title={stats.changeRequests === 0 ? 'Request a change on at least one item first' : undefined}
            onClick={() => setConfirm('send')}
            className="flex items-center gap-1.5 px-3.5 py-2 text-[12px] font-semibold rounded-md border border-[#FBD38D] bg-[#FFFAF0] text-[#9C4221] hover:bg-[#FEEBC8] disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ListTodo size={14} /> Submit All Request Changes
            {stats.changeRequests > 0 && <span className="rounded-full bg-[#9C4221] text-white text-[10px] px-1.5">{stats.changeRequests}</span>}
          </button>
          <button
            type="button"
            disabled={locked}
            onClick={() => setConfirm('approve')}
            className="flex items-center gap-1.5 px-3.5 py-2 text-[12px] font-bold rounded-md bg-[#103633] text-white hover:bg-[#164844] disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <CheckCircle2 size={14} /> Approve Entire Plan
          </button>
        </div>
      </div>

      {/* Progress */}
      <div className="bg-white rounded-lg border border-[#EDF2F7] shadow-sm p-4">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-[15px] font-bold text-text-primary">
            <ClipboardCheck size={16} /> Budget Approval Progress
          </h2>
          <div className="flex items-center gap-3">
            <span className="font-mono text-[12px] text-text-secondary">
              {stats.unitsApproved} of {stats.units} items ({progress}%)
            </span>
            <button type="button" onClick={() => setShowChecklist(true)} className="flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-bold text-white bg-[#103633] rounded-md hover:bg-[#164844]">
              <ListChecks size={14} /> Follow Checklist
            </button>
          </div>
        </div>
        <ProgressBar value={progress} className="h-2 mt-3" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
          {[
            { label: 'Events', approved: stats.eventsApproved, total: plan.events.length, pending: stats.eventsPending },
            { label: 'Club Equipment', approved: stats.annualApproved, total: plan.annualPurchases.length, pending: stats.annualPending },
          ].map((t) => (
            <div key={t.label} className={cn('flex items-center justify-between rounded-md px-3 py-2.5 border', t.pending ? 'bg-[#FFFAF0] border-[#FEEBC8]' : 'bg-[#F0FFF4] border-[#C6F6D5]')}>
              <span className="flex items-center gap-2 text-[13px] font-semibold text-text-primary">
                {t.pending ? <AlertTriangle size={14} className="text-[#D69E2E]" /> : <CheckCircle2 size={14} className="text-[#38A169]" />}
                {t.label}
              </span>
              <span className="flex items-center gap-3 text-[12px]">
                <span className="font-mono text-text-secondary">
                  {t.approved} of {t.total} approved
                </span>
                {t.pending > 0 && <span className="text-[#C53030] font-medium">{t.pending} pending review</span>}
              </span>
            </div>
          ))}
        </div>
      </div>

      {locked && (
        <div
          className={cn(
            'rounded-md px-4 py-3 text-[13px] border',
            status === 'APPROVED'
              ? 'bg-[#F0FFF4] border-[#C6F6D5] text-[#276749]'
              : status === 'REJECTED'
                ? 'bg-[#FFF5F5] border-[#FED7D7] text-[#9B2C2C]'
                : 'bg-[#F7FAFA] border-[#E2E8F0] text-[#4A5568]',
          )}
        >
          {status === 'APPROVED'
            ? 'This submission is approved. It is read-only.'
            : status === 'REJECTED'
              ? plan.submitType === 'ADDITION'
                ? 'This adjustment request was rejected: the plan went back to its approved version.'
                : 'This submission was rejected.'
              : status === 'CHANGES_REQUESTED'
                ? 'Change requests were sent to the club. Waiting for the resubmission.'
                : entry.submission.status === 'WITHDRAWN'
                  ? 'The club withdrew this submission.'
                  : 'Read-only: only the Chairman reviews submissions.'}
          {plan.decisionNote && (
            <>
              <br />
              <strong>Decision note:</strong> {plan.decisionNote}
            </>
          )}
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-[#EDF2F7]">
        {(
          [
            { key: 'events', label: `Events (${plan.events.length})`, pending: stats.eventsPending, icon: <CalendarDays size={14} /> },
            { key: 'annual', label: `Annual Purchases (${plan.annualPurchases.length})`, pending: stats.annualPending, icon: <Package size={14} /> },
          ] as const
        ).map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={cn(
              'flex items-center gap-2 px-4 py-2.5 text-[13px] font-semibold border-b-2 -mb-px transition-colors',
              tab === t.key ? 'border-[#103633] text-[#103633]' : 'border-transparent text-text-muted hover:text-text-primary',
            )}
          >
            {t.icon}
            {t.label}
            {t.pending > 0 && <span className="rounded bg-[#FED7D7] text-[#C53030] text-[10px] font-bold px-1.5 py-0.5">{t.pending} pending</span>}
          </button>
        ))}
      </div>

      {tab === 'events' ? (
        <EventsTab stats={stats} onReviewEvent={reviewEvent} onApproveEvent={store.canDecide ? store.approveEvent : undefined} onUndoEvent={store.canDecide ? store.undoEvent : undefined} busy={store.busy} />
      ) : (
        <AnnualTab
          items={plan.annualPurchases}
          total={stats.annualTotal}
          locked={locked}
          onApprove={(item) => store.decide(item.id, 'APPROVED')}
          onRequestField={(item, field, label) => setChangeFor({ item, field, label })}
          onCancelRequest={(reviewItemId) => store.undoRequest(reviewItemId)}
          onUndo={(item) => store.decide(item.id, 'PENDING')}
          onComments={setCommentsFor}
        />
      )}

      {showChecklist && (
        <ChecklistModal
          plan={plan}
          stats={stats}
          onClose={() => setShowChecklist(false)}
          onReviewEvent={reviewEvent}
          onReviewAnnual={() => {
            setTab('annual');
            setShowChecklist(false);
          }}
        />
      )}

      {changeFor && (
        <RequestChangeDialog
          subject={`${changeFor.item.name} · ${changeFor.label}`}
          defaultField={changeFor.field}
          onCancel={() => setChangeFor(null)}
          onSubmit={(message) => {
            store.requestChange(changeFor.item.id, message, changeFor.field);
            setChangeFor(null);
          }}
        />
      )}

      {commentsFor && (
        <CommentsDialog
          subject={commentsFor.name}
          comments={plan.annualPurchases.find((a) => a.id === commentsFor.id)?.comments ?? []}
          canReply={commentsFor.requests.length > 0}
          onReply={(message) => store.comment(message, commentsFor.requests[0]?.reviewItemId ?? null)}
          onClose={() => setCommentsFor(null)}
        />
      )}

      {confirm === 'send' && (
        <ConfirmDialog
          title="Send change requests"
          confirmLabel={store.busy ? 'Sending…' : 'Send to club'}
          message={
            <div className="flex flex-col gap-2">
              <span>
                Send <strong>{stats.changeRequests}</strong> change request(s) to <strong>{plan.club.name}</strong>? Everything you did not
                ask to change is approved and stays approved in the next round.
              </span>
              <textarea
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Message to the club (optional)"
                className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-[13px] focus:outline-none focus:border-[#103633] resize-none"
              />
            </div>
          }
          onCancel={() => setConfirm(null)}
          onConfirm={() =>
            store.approveAllPending(false, () => store.complete(note.trim() || undefined, finish(`Change requests sent to ${plan.club.name}.`)))
          }
        />
      )}

      {confirm === 'approve' && (
        <ConfirmDialog
          title="Approve entire plan"
          confirmLabel="Approve plan"
          message={
            <>
              Approve every event and annual purchase of <strong>{plan.club.name}</strong> (
              {formatVnd(stats.eventsTotal + stats.annualTotal)}₫)?
              {stats.changeRequests > 0 && ` The ${stats.changeRequests} open change request(s) will be dropped.`}
            </>
          }
          onCancel={() => setConfirm(null)}
          onConfirm={() =>
            store.approveAllPending(true, () => store.complete(undefined, finish(`${plan.club.name} plan approved.`)))
          }
        />
      )}
      {confirm === 'reject' && (
        <ConfirmDialog
          danger
          title="Reject entire plan"
          confirmLabel="Reject plan"
          message={
            <div className="flex flex-col gap-2">
              <span>
                {plan.submitType === 'ADDITION' ? (
                  <>
                    Reject this adjustment request of <strong>{plan.club.name}</strong>? The plan goes back to its approved version.
                  </>
                ) : (
                  <>
                    Reject the whole plan of <strong>{plan.club.name}</strong>?
                  </>
                )}
              </span>
              <textarea
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Reason (required)"
                className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-[13px] focus:outline-none focus:border-[#103633] resize-none"
              />
            </div>
          }
          onCancel={() => setConfirm(null)}
          onConfirm={() => {
            if (!note.trim()) {
              toast.error('Write the reason for the rejection.');
              return;
            }
            store.reject(note.trim(), finish(`${plan.club.name}: submission rejected.`));
          }}
        />
      )}
    </div>
  );
}
