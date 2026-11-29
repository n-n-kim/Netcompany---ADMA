import { useState } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { ArrowRight, Check, CheckCircle2, ChevronLeft, ChevronRight, Info, Pencil, RotateCcw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { FIELD_LABELS, REVIEWABLE_FIELDS } from '@/types/planning';
import { useReviewPlan } from '../hooks/useReviewPlans';
import { eventStats, folderStats, formatVnd, lineTotal } from '../utils/review';
import type { ReviewBudgetItem, ReviewEvent } from '../types';
import { CommentCount, CommentsDialog, DecisionBadge, RequestChangeDialog } from './ReviewParts';
import { EventReviewHeader } from './EventReviewHeader';
import { reviewBase } from '../utils/review';

const ITEM_GRID = 'grid-cols-[minmax(110px,1.4fr)_minmax(90px,1fr)_112px_88px_48px_64px_100px_92px]';

/**
 * One reviewable value of a budget item. Hover: a yellow "Request Change" button (open review).
 * With a request: highlighted; hover shows the reason and lets the Chairman cancel it.
 */
export function ReqField({
  request,
  canRequest,
  onRequest,
  onCancel,
  className,
  children,
}: {
  request?: { reviewItemId: string; comment: string };
  canRequest: boolean;
  onRequest: () => void;
  onCancel: (reviewItemId: string) => void;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        'group/f relative -mx-1.5 rounded px-1.5 py-1 min-h-[30px] flex items-center',
        request ? 'bg-[#FEF3C7] ring-1 ring-[#F6AD55]' : canRequest && 'hover:bg-[#FFFBEB] hover:ring-1 hover:ring-[#F6E05E]',
        className,
      )}
    >
      <div className="min-w-0 w-full">{children}</div>
      {canRequest && !request && (
        <button
          type="button"
          onClick={onRequest}
          className="invisible group-hover/f:visible absolute right-0 top-full z-20 -mt-0.5 flex items-center gap-1 whitespace-nowrap rounded-md border border-[#F6E05E] bg-[#FFFBEB] px-2 py-0.5 text-[11px] font-semibold text-[#B7791F] shadow-sm hover:bg-[#FEF3C7]"
        >
          <Pencil size={11} /> Request Change
        </button>
      )}
      {request && (
        <div className="invisible group-hover/f:visible absolute right-0 top-full z-30 pt-1 w-64">
          <div className="rounded-md border border-[#FBD38D] bg-white p-2.5 shadow-xl text-left">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#B7791F]">Reason</p>
            <p className="mt-0.5 text-[12px] text-[#744210] whitespace-pre-wrap">{request.comment}</p>
            {canRequest && (
              <button type="button" onClick={() => onCancel(request.reviewItemId)} className="mt-1.5 text-[11px] font-semibold text-[#718096] hover:text-[#C53030]">
                Cancel request
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function ItemRow({
  item,
  event,
  locked,
  onApprove,
  onRequestField,
  onCancelRequest,
  onUndo,
}: {
  item: ReviewBudgetItem;
  event: ReviewEvent;
  locked: boolean;
  onApprove: () => void;
  onRequestField: (field: string, label: string) => void;
  onCancelRequest: (reviewItemId: string) => void;
  onUndo: () => void;
}) {
  const req = (field: string) => item.requests.find((r) => r.field === field || (field === 'name' && r.field === null));
  const f = (field: string, label: string, className: string, children: React.ReactNode) => (
    <ReqField request={req(field)} canRequest={!locked} onRequest={() => onRequestField(field, label)} onCancel={onCancelRequest} className={className}>
      {children}
    </ReqField>
  );
  return (
    <div className={cn(`grid ${ITEM_GRID} gap-2 px-4 py-3 border-b border-[#F1F5F5] items-center text-[13px]`, item.decision === 'CHANGE_REQUESTED' && 'bg-[#FFF8F8]')}>
      {f(
        'name',
        'Title',
        '',
        <p className="flex items-center gap-1.5 font-semibold text-text-primary truncate">
          {item.title}
          {item.change && (
            <span className="rounded border border-[#90CDF4] bg-[#EBF8FF] px-1.5 py-px text-[9px] font-bold uppercase text-[#2B6CB0]">
              {item.change === 'ADDED' ? 'New' : 'Changed'}
            </span>
          )}
        </p>,
      )}
      {f('vendorId', 'Vendor', 'text-[12px] text-text-secondary', <span className="block truncate" title={item.vendor}>{item.vendor ?? '—'}</span>)}
      {f(
        'quantityMode',
        'Quantity type',
        'justify-center text-center',
        <span
          className={cn(
            'inline-block rounded px-2 py-0.5 text-[10px] font-bold uppercase',
            item.dependsOnParticipant ? 'bg-[#E6F4EA] text-[#0B6B38]' : 'bg-[#EDF2F7] text-[#4A5568]',
          )}
        >
          {item.dependsOnParticipant ? 'Per participant' : 'Fixed'}
        </span>,
      )}
      {f('unitPrice', 'Unit price', 'text-right tabular-nums', formatVnd(item.unitPrice))}
      {f('quantity', 'Quantity', 'text-center font-mono', item.quantity)}
      <span className="text-center">
        <span className="rounded bg-[#EDF2F7] px-2 py-0.5 font-mono text-[11px] text-text-secondary">
          {item.sessionsIncluded}/{event.sessionCount}
        </span>
      </span>
      <span className="text-right tabular-nums font-semibold">{formatVnd(lineTotal(item))}</span>
      <span className="flex items-center justify-end gap-2">
        {locked ? (
          <span className="text-[11px] text-text-muted">{item.decision === 'APPROVED' ? 'Approved' : 'Review closed'}</span>
        ) : item.decision === 'PENDING' ? (
          <button type="button" onClick={onApprove} className="flex items-center gap-1 px-3 py-1.5 text-[11px] font-bold text-white bg-[#103633] rounded-md hover:bg-[#164844]">
            <Check size={12} /> Approve
          </button>
        ) : (
          <button type="button" onClick={onUndo} className="flex items-center gap-1 px-3 py-1.5 text-[11px] font-semibold text-white bg-[#103633] rounded-md hover:bg-[#164844]">
            <RotateCcw size={12} /> Undo
          </button>
        )}
      </span>
    </div>
  );
}

function ItemHeader() {
  return (
    <div className={`grid ${ITEM_GRID} gap-2 px-4 py-2.5 border-b border-[#EDF2F7] bg-[#F7FAFA] text-[10px] font-semibold uppercase tracking-wider text-text-muted`}>
      <span>Budget item</span>
      <span>Vendor</span>
      <span className="text-center">Quantity type</span>
      <span className="text-right">Unit price</span>
      <span className="text-center">Qty</span>
      <span className="text-center">Sessions</span>
      <span className="text-right">Line total</span>
      <span className="text-right">Action</span>
    </div>
  );
}

/** Step 2 of an event review: every budget item, folder by folder. */
export function EventBudgetReview({ planId, eventId }: { planId: string; eventId: string }) {
  const navigate = useNavigate();
  const { entry, store, isLoading } = useReviewPlan(planId);
  const [folderIndex, setFolderIndex] = useState(0);
  const [changeFor, setChangeFor] = useState<{ item: ReviewBudgetItem; field: string; label: string } | null>(null);

  if (isLoading) return <p className="py-16 text-center text-[13px] text-text-muted">Loading…</p>;
  const plan = entry?.plan;
  const event = plan?.events.find((e) => e.id === eventId);
  if (!entry || !plan || !event) {
    return <p className="py-16 text-center text-[13px] text-text-muted">This event does not exist.</p>;
  }

  const stats = eventStats(event);
  // An approved event is view only: the Chairman takes the approval back from the plan page.
  const approvedView = !entry.locked && stats.decision === 'APPROVED';
  const locked = entry.locked || approvedView;
  const folder = event.folders[Math.min(folderIndex, event.folders.length - 1)];
  const fStats = folder ? folderStats(folder.items) : null;
  const pendingLeft = stats.items.filter((i) => i.decision === 'PENDING').length;

  const rowProps = (item: ReviewBudgetItem) => ({
    item,
    event,
    locked,
    onApprove: () => store.decide(item.id, 'APPROVED'),
    onRequestField: (field: string, label: string) => setChangeFor({ item, field, label }),
    onCancelRequest: (reviewItemId: string) => store.undoRequest(reviewItemId),
    onUndo: () => store.decide(item.id, 'PENDING'),
  });

  const complete = () => {
    if (pendingLeft > 0) return;
    toast.success(
      stats.itemsChangeRequested > 0
        ? `${event.title}: ${stats.itemsChangeRequested} change request(s). Send them from the plan review.`
        : `${event.title}: every budget item is approved.`,
    );
    navigate(`${reviewBase(plan)}/${plan.id}`);
  };
  const approveFolder = () => folder?.items.filter((i) => i.decision === 'PENDING').forEach((i) => store.decide(i.id, 'APPROVED'));

  return (
    <div className="flex flex-col gap-4 min-h-full">
      <EventReviewHeader plan={plan} event={event} step={2} crumb="Budget Breakdown" />
      {approvedView && (
        <div className="flex items-center gap-2 rounded-md border border-[#9AE6B4] bg-[#F0FFF4] px-4 py-2.5 text-[12px] text-[#276749]">
          <CheckCircle2 size={14} /> This event is approved. It is view only; use Undo on the plan page to review it again.
        </div>
      )}

      <div className="flex items-center justify-end">
        <span className="flex items-center gap-1.5 text-[12px] text-text-muted">
          <Info size={13} /> Total budgeted: <span className="tabular-nums font-bold text-text-primary">{formatVnd(stats.total)} VND</span>
        </span>
      </div>

      {(
        <div className="grid grid-cols-[260px_1fr] gap-4 items-start">
          {/* Category tree */}
          <div className="bg-white rounded-lg border border-[#EDF2F7] shadow-sm overflow-hidden">
            <div className="p-3">
              <div className="flex flex-col gap-1.5">
                {event.folders.map((f, i) => {
                  const s = folderStats(f.items);
                  const done = s.decision === 'APPROVED';
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFolderIndex(i)}
                      className={cn(
                        'flex items-center gap-3 rounded-md px-2.5 py-2.5 text-left border transition-colors',
                        i === folderIndex ? 'bg-[#F7FAFA] border-[#103633]' : 'border-[#EDF2F7] hover:bg-[#F7FAFA]',
                      )}
                    >
                      <span
                        className={cn(
                          'size-7 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0',
                          done
                            ? 'bg-[#2F855A] text-white'
                            : s.decision === 'CHANGE_REQUESTED'
                              ? 'bg-[#FED7D7] text-[#C53030]'
                              : 'bg-[#FEFCBF] text-[#975A16]',
                        )}
                      >
                        {done ? <Check size={13} strokeWidth={3} /> : `${s.approved}/${s.total}`}
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="block text-[13px] font-semibold text-text-primary leading-snug">
                          {i + 1}. {f.name}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Folder */}
          {folder && fStats && (
            <div className="bg-white rounded-lg border border-[#EDF2F7] shadow-sm">
              <div className="flex items-center justify-between px-4 py-3 border-b border-[#EDF2F7]">
                <span className="flex items-center gap-2">
                  <span className="text-[13px] font-bold uppercase tracking-wide text-text-primary">
                    {folder.name}
                  </span>
                  <DecisionBadge decision={fStats.decision} label={`${fStats.approved}/${fStats.total} approved`} />
                </span>
                <span className="flex items-center gap-3">
                  <span className="text-[12px] text-text-muted">
                    <span className="tabular-nums font-bold text-text-primary">{formatVnd(fStats.subtotal)} VND</span>
                  </span>
                  <span className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={folderIndex === 0}
                      onClick={() => setFolderIndex((i) => i - 1)}
                      className="p-1 rounded border border-[#E2E8F0] disabled:opacity-30"
                    >
                      <ChevronLeft size={14} />
                    </button>
                    <button
                      type="button"
                      disabled={folderIndex >= event.folders.length - 1}
                      onClick={() => setFolderIndex((i) => i + 1)}
                      className="p-1 rounded border border-[#E2E8F0] disabled:opacity-30"
                    >
                      <ChevronRight size={14} />
                    </button>
                  </span>
                </span>
              </div>
              <div>
                <div>
                  <ItemHeader />
                  {folder.items.map((item) => (
                    <ItemRow key={item.id} {...rowProps(item)} />
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between px-4 py-2.5 text-[12px] text-text-muted">
                <span>
                  Folder {folderIndex + 1} of {event.folders.length}
                </span>
                {folderIndex < event.folders.length - 1 && (
                  <button type="button" onClick={() => setFolderIndex((i) => i + 1)} className="font-semibold text-[#103633] hover:underline">
                    Next: {folderIndex + 2}. {event.folders[folderIndex + 1].name} →
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      <span className="flex-1" />
      {/* Footer: stays at the bottom of the scroll area */}
      <div className="sticky bottom-0 -mx-6 -mb-6 z-20 bg-white border-t border-[#EDF2F7] px-6 py-3 flex items-center justify-between shadow-[0_-2px_8px_rgba(16,54,51,0.06)]">
        <span className="flex items-center gap-2 text-[12px] text-text-muted">
          <CheckCircle2 size={14} className={pendingLeft ? 'text-[#A0AEC0]' : 'text-[#38A169]'} />
          {pendingLeft
            ? `Review in progress • ${stats.itemsApproved} of ${stats.itemCount} base items approved`
            : `All ${stats.itemCount} items reviewed • ${stats.itemsChangeRequested} change request(s)`}
        </span>
        <span className="flex items-center gap-2">
          {!locked && folder && folder.items.some((i) => i.decision === 'PENDING') && (
            <button
              type="button"
              disabled={store.busy}
              onClick={approveFolder}
              className="px-4 py-2 text-[12px] font-semibold border border-[#E2E8F0] rounded-md hover:bg-[#F7FAFA]"
            >
              Approve all in this folder
            </button>
          )}
          <button
            type="button"
            disabled={pendingLeft > 0 && !locked}
            title={pendingLeft > 0 ? `${pendingLeft} item(s) still need a decision` : undefined}
            onClick={complete}
            className="flex items-center gap-1.5 px-4 py-2 text-[12px] font-bold text-white bg-[#103633] rounded-md hover:bg-[#164844] disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Done, back to plan <ArrowRight size={14} />
          </button>
        </span>
      </div>

      {changeFor && (
        <RequestChangeDialog
          subject={`${changeFor.item.title} · ${changeFor.label}`}
          defaultField={changeFor.field}
          onCancel={() => setChangeFor(null)}
          onSubmit={(message) => {
            store.requestChange(changeFor.item.id, message, changeFor.field);
            setChangeFor(null);
          }}
        />
      )}

    </div>
  );
}
