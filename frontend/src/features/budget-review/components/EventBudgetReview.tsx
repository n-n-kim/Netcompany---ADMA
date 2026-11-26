import { useState } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { ArrowRight, Check, CheckCircle2, ChevronLeft, ChevronRight, GitBranch, Info, List, Pencil, RotateCcw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { FIELD_LABELS, REVIEWABLE_FIELDS } from '@/types/planning';
import { useReviewPlan } from '../hooks/useReviewPlans';
import { eventStats, folderStats, formatVnd, lineTotal } from '../utils/review';
import type { ReviewBudgetItem, ReviewEvent } from '../types';
import { CommentCount, CommentsDialog, DecisionBadge, RequestChangeDialog } from './ReviewParts';
import { EventReviewHeader } from './EventReviewHeader';

const ITEM_GRID = 'grid-cols-[minmax(150px,1fr)_92px_40px_64px_104px_100px_150px]';

function ItemRow({
  item,
  event,
  locked,
  folderName,
  onApprove,
  onRequestChange,
  onUndo,
  onComments,
}: {
  item: ReviewBudgetItem;
  event: ReviewEvent;
  locked: boolean;
  folderName?: string;
  onApprove: () => void;
  onRequestChange: () => void;
  onUndo: () => void;
  onComments: () => void;
}) {
  return (
    <div
      className={cn(
        `grid ${ITEM_GRID} gap-2 px-4 py-3 border-b border-[#F1F5F5] items-center text-[13px]`,
        item.decision === 'CHANGE_REQUESTED' && 'bg-[#FFF8F8]',
      )}
    >
      <div className="min-w-0">
        <p className="flex items-center gap-1.5 font-semibold text-text-primary truncate">
          {item.title}
          {item.change && (
            <span className="rounded border border-[#90CDF4] bg-[#EBF8FF] px-1.5 py-px text-[9px] font-bold uppercase text-[#2B6CB0]">
              {item.change === 'ADDED' ? 'New' : 'Changed'}
            </span>
          )}
        </p>
        <p className="flex items-center gap-2 font-mono text-[11px] text-text-muted">
          {item.code}
          {item.vendor && <span className="font-sans">{item.vendor}</span>}
          {folderName && <span className="font-sans">· {folderName}</span>}
          <CommentCount count={item.comments.length} onClick={onComments} />
        </p>
        {item.requests.map((r) => (
          <p key={r.reviewItemId} className="mt-1 rounded border border-[#FBD38D] bg-[#FFFAF0] px-2 py-1 text-[11px] text-[#744210] whitespace-normal">
            <strong>{r.field ? FIELD_LABELS[r.field] ?? r.field : 'Item'}:</strong> {r.comment}
          </p>
        ))}
      </div>
      <span className="text-right font-mono">{formatVnd(item.unitPrice)}</span>
      <span className="text-center font-mono">{item.quantity}</span>
      <span className="text-center">
        <span className="rounded bg-[#EDF2F7] px-2 py-0.5 font-mono text-[11px] text-text-secondary">
          {item.sessionsIncluded}/{event.sessionCount}
        </span>
      </span>
      <span className="text-right font-mono font-semibold">{formatVnd(lineTotal(item))}</span>
      <span className="text-center">
        <DecisionBadge decision={item.decision}  />
      </span>
      <span className="flex items-center justify-end gap-2">
        {locked ? (
          <span className="text-[11px] text-text-muted">Review closed</span>
        ) : item.decision === 'PENDING' ? (
          <>
            <button type="button" onClick={onRequestChange} className="flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-[#9C4221] border border-[#FBD38D] bg-[#FFFAF0] rounded-md hover:bg-[#FEEBC8]">
              <Pencil size={12} /> Change
            </button>
            <button type="button" onClick={onApprove} className="flex items-center gap-1 px-3 py-1.5 text-[11px] font-bold text-white bg-[#103633] rounded-md hover:bg-[#164844]">
              <Check size={12} /> Approve
            </button>
          </>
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
      <span className="text-right">Unit price</span>
      <span className="text-center">Qty</span>
      <span className="text-center">Sessions</span>
      <span className="text-right">Line total</span>
      <span className="text-center">Status</span>
      <span className="text-right">Action</span>
    </div>
  );
}

/** Step 2 of an event review: every budget item, folder by folder. */
export function EventBudgetReview({ planId, eventId }: { planId: string; eventId: string }) {
  const navigate = useNavigate();
  const { entry, store, isLoading } = useReviewPlan(planId);
  const [view, setView] = useState<'tree' | 'list'>('tree');
  const [folderIndex, setFolderIndex] = useState(0);
  const [changeFor, setChangeFor] = useState<ReviewBudgetItem | null>(null);
  const [commentsFor, setCommentsFor] = useState<ReviewBudgetItem | null>(null);

  if (isLoading) return <p className="py-16 text-center text-[13px] text-text-muted">Loading…</p>;
  const plan = entry?.plan;
  const event = plan?.events.find((e) => e.id === eventId);
  if (!entry || !plan || !event) {
    return <p className="py-16 text-center text-[13px] text-text-muted">This event does not exist.</p>;
  }

  const locked = entry.locked;
  const stats = eventStats(event);
  const folder = event.folders[Math.min(folderIndex, event.folders.length - 1)];
  const fStats = folder ? folderStats(folder.items) : null;
  const pendingLeft = stats.items.filter((i) => i.decision === 'PENDING').length;

  const rowProps = (item: ReviewBudgetItem) => ({
    item,
    event,
    locked,
    onApprove: () => store.decide(item.id, 'APPROVED'),
    onRequestChange: () => setChangeFor(item),
    onUndo: () => store.decide(item.id, 'PENDING'),
    onComments: () => setCommentsFor(item),
  });

  const complete = () => {
    if (pendingLeft > 0) return;
    toast.success(
      stats.itemsChangeRequested > 0
        ? `${event.title}: ${stats.itemsChangeRequested} change request(s). Send them from the plan review.`
        : `${event.title}: every budget item is approved.`,
    );
    navigate(`/approval-queue/${plan.id}`);
  };
  const approveFolder = () => folder?.items.filter((i) => i.decision === 'PENDING').forEach((i) => store.decide(i.id, 'APPROVED'));

  return (
    <div className="flex flex-col gap-4 min-h-full">
      <EventReviewHeader plan={plan} event={event} step={2} crumb="Budget Breakdown" />

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1 border-b border-[#EDF2F7]">
          {(
            [
              { key: 'tree', label: 'Progress Tree', icon: <GitBranch size={14} /> },
              { key: 'list', label: 'Item List', icon: <List size={14} /> },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setView(t.key)}
              className={cn(
                'flex items-center gap-2 px-4 py-2 text-[13px] font-semibold border-b-2 -mb-px',
                view === t.key ? 'border-[#103633] text-[#103633]' : 'border-transparent text-text-muted hover:text-text-primary',
              )}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>
        <span className="flex items-center gap-1.5 text-[12px] text-text-muted">
          <Info size={13} /> Total budgeted: <span className="font-mono font-bold text-text-primary">{formatVnd(stats.total)} VND</span>
        </span>
      </div>

      {view === 'tree' ? (
        <div className="grid grid-cols-[260px_1fr] gap-4 items-start">
          {/* Category tree */}
          <div className="bg-white rounded-lg border border-[#EDF2F7] shadow-sm overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#EDF2F7]">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-text-secondary">Category review tree</p>
                <p className="text-[11px] text-text-muted">Select folder to inspect & review items</p>
              </div>
              <span className="rounded bg-[#EDF2F7] px-2 py-0.5 text-[10px] font-bold uppercase text-text-muted">{event.folders.length} folders</span>
            </div>
            <div className="p-3">
              <div className="flex items-center justify-between px-1 pb-2 text-[10px] font-bold uppercase tracking-wider">
                <span className="text-text-secondary">A. Event template (base items)</span>
                <span className="text-[#2F855A]">
                  {stats.itemsApproved}/{stats.itemCount} done
                </span>
              </div>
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
                        <span className="block text-[11px] text-text-muted">
                          {done ? 'Done' : s.decision === 'CHANGE_REQUESTED' ? 'Change requested' : 'In review'} · {s.approved}/{s.total} ·{' '}
                          {formatVnd(s.subtotal)}₫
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
            <div className="bg-white rounded-lg border border-[#EDF2F7] shadow-sm overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b border-[#EDF2F7]">
                <span className="flex items-center gap-2">
                  <span className={cn('size-2 rounded-full', fStats.decision === 'APPROVED' ? 'bg-[#38A169]' : 'bg-[#D69E2E]')} />
                  <span className="text-[13px] font-bold uppercase tracking-wide text-text-primary">
                    Folder {folderIndex + 1}: {folder.name}
                  </span>
                  <DecisionBadge decision={fStats.decision} label={`${fStats.approved}/${fStats.total} approved`} />
                </span>
                <span className="flex items-center gap-3">
                  <span className="text-[12px] text-text-muted">
                    Folder subtotal: <span className="font-mono font-bold text-text-primary">{formatVnd(fStats.subtotal)} VND</span>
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
              <div className="overflow-x-auto">
                <div className="min-w-[760px]">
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
      ) : (
        <div className="bg-white rounded-lg border border-[#EDF2F7] shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <div className="min-w-[760px]">
              <ItemHeader />
              {event.folders.flatMap((f) => f.items.map((item) => <ItemRow key={item.id} {...rowProps(item)} folderName={f.name} />))}
            </div>
          </div>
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
          subject={changeFor.title}
          fields={[{ value: '', label: 'Whole item' }, ...REVIEWABLE_FIELDS.ITEM.map((f) => ({ value: f, label: FIELD_LABELS[f] ?? f }))]}
          onCancel={() => setChangeFor(null)}
          onSubmit={(message, field) => {
            store.requestChange(changeFor.id, message, field);
            setChangeFor(null);
          }}
        />
      )}

      {commentsFor && (
        <CommentsDialog
          subject={commentsFor.title}
          comments={event.folders.flatMap((f) => f.items).find((i) => i.id === commentsFor.id)?.comments ?? []}
          canReply={commentsFor.requests.length > 0}
          onReply={(message) => store.comment(message, commentsFor.requests[0]?.reviewItemId ?? null)}
          onClose={() => setCommentsFor(null)}
        />
      )}
    </div>
  );
}
