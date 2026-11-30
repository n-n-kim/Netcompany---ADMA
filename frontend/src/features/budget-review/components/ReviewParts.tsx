import { useState } from 'react';
import { ChevronRight, MessageSquare, Pencil, X } from 'lucide-react';
import { Link } from 'react-router';
import { cn } from '@/lib/utils';
import type { PlanQueueStatus, ReviewDecision } from '../types';

// Small building blocks shared by the review screens.

const DECISION_STYLE: Record<ReviewDecision, { label: string; className: string }> = {
  PENDING: { label: 'Pending', className: 'bg-[#FFFAEB] text-[#B7791F] border-[#F6E05E]' },
  APPROVED: { label: 'Approved', className: 'bg-[#F0FFF4] text-[#276749] border-[#9AE6B4]' },
  CHANGE_REQUESTED: { label: 'Change requested', className: 'bg-[#FFF5F5] text-[#C53030] border-[#FEB2B2]' },
};

export function DecisionBadge({ decision, label }: { decision: ReviewDecision; label?: string }) {
  const style = DECISION_STYLE[decision];
  return (
    <span
      className={cn(
        'inline-flex items-center px-2 py-0.5 rounded border text-[10px] font-bold uppercase tracking-wider whitespace-nowrap',
        style.className,
      )}
    >
      {label ?? style.label}
    </span>
  );
}

const QUEUE_STYLE: Record<PlanQueueStatus, { label: string; className: string; dot: string }> = {
  NOT_SUBMITTED: { label: 'Not submitted', className: 'bg-[#EDF2F7] text-[#4A5568]', dot: 'bg-[#A0AEC0]' },
  PENDING_REVIEW: { label: 'Pending review', className: 'bg-[#FFFAEB] text-[#B7791F]', dot: 'bg-[#D69E2E]' },
  IN_REVIEW: { label: 'In review', className: 'bg-[#EBF8FF] text-[#2B6CB0]', dot: 'bg-[#3182CE]' },
  CHANGES_REQUESTED: { label: 'Changes requested', className: 'bg-[#FFF5F5] text-[#C53030]', dot: 'bg-[#E53E3E]' },
  APPROVED: { label: 'Approved', className: 'bg-[#F0FFF4] text-[#276749]', dot: 'bg-[#38A169]' },
  REJECTED: { label: 'Rejected', className: 'bg-[#2D3748] text-white', dot: 'bg-[#E53E3E]' },
};

export function QueueStatusBadge({ status, variant = 'pill' }: { status: PlanQueueStatus; variant?: 'pill' | 'badge' }) {
  const style = QUEUE_STYLE[status];
  if (variant === 'badge') {
    // same shape as the plan status badge: square, bordered, uppercase, no dot
    return (
      <span
        className={cn(
          'inline-flex items-center px-2.5 py-1 rounded border border-current/25 text-[11px] font-bold uppercase tracking-wider whitespace-nowrap',
          style.className,
        )}
      >
        {style.label}
      </span>
    );
  }
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap',
        style.className,
      )}
    >
      <span className={cn('size-1.5 rounded-full', style.dot)} />
      {style.label}
    </span>
  );
}

export function ProgressBar({ value, className }: { value: number; className?: string }) {
  return (
    <div className={cn('h-1.5 rounded-full bg-[#E2E8F0] overflow-hidden', className)}>
      <div className="h-full rounded-full bg-[#2F855A] transition-all" style={{ width: `${Math.min(100, value)}%` }} />
    </div>
  );
}

export function Breadcrumbs({ items }: { items: Array<{ label: string; to?: string }> }) {
  return (
    <nav className="flex items-center gap-1.5 text-[12px] text-text-muted flex-wrap">
      {items.map((item, i) => (
        <span key={i} className="flex items-center gap-1.5">
          {i > 0 && <ChevronRight size={12} className="opacity-60" />}
          {item.to ? (
            <Link to={item.to} className="hover:text-[#103633] hover:underline">
              {item.label}
            </Link>
          ) : (
            <span className="font-mono font-semibold text-text-primary">{item.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}

export function CommentCount({ count, onClick }: { count: number; onClick?: () => void }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick?.();
      }}
      className={cn('inline-flex items-center gap-1 text-[12px]', count ? 'text-[#2D3748] hover:text-[#103633]' : 'text-[#A0AEC0]', !onClick && 'cursor-default')}
    >
      <MessageSquare size={13} />
      {count}
    </button>
  );
}

/** Base modal: dim backdrop + card. */
export function Modal({
  title,
  icon,
  onClose,
  children,
  footer,
  width = 'max-w-md',
  tone = 'light',
}: {
  title: string;
  icon?: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  width?: string;
  tone?: 'light' | 'dark';
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[2px] p-4" onClick={onClose}>
      <div
        className={cn('w-full bg-white rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]', width)}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={cn(
            'px-5 py-3.5 flex items-center justify-between',
            tone === 'dark' ? 'bg-[#103633] text-white' : 'bg-[#FAFCFC] border-b border-[#EDF2F7] text-[#181c1e]',
          )}
        >
          <div className="flex items-center gap-2.5">
            {icon}
            <h3 className="text-[15px] font-bold">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={cn('p-1 rounded', tone === 'dark' ? 'hover:bg-white/10' : 'text-[#718096] hover:text-[#181c1e]')}
          >
            <X size={16} />
          </button>
        </div>
        <div className="overflow-y-auto">{children}</div>
        {footer && <div className="px-5 py-3 border-t border-[#EDF2F7] bg-[#FAFCFC] flex items-center gap-2">{footer}</div>}
      </div>
    </div>
  );
}

/** Ask the club for a change. With `fields`, the Chairman picks which field (or the whole object). */
export function RequestChangeDialog({
  subject,
  fields,
  defaultField = null,
  onCancel,
  onSubmit,
}: {
  subject: string;
  fields?: Array<{ value: string; label: string }>;
  defaultField?: string | null;
  onCancel: () => void;
  onSubmit: (message: string, field: string | null) => void;
}) {
  const [message, setMessage] = useState('');
  const [field, setField] = useState<string | null>(defaultField);
  return (
    <Modal
      title="Request change"
      onClose={onCancel}
      footer={
        <>
          <span className="flex-1" />
          <button type="button" onClick={onCancel} className="px-4 py-2 text-[12px] font-medium text-[#718096] border border-[#E2E8F0] rounded-md hover:bg-white">
            Cancel
          </button>
          <button
            type="button"
            disabled={!message.trim()}
            onClick={() => onSubmit(message.trim(), field)}
            className={cn(
              'px-4 py-2 text-[12px] font-bold text-white rounded-md',
              message.trim() ? 'bg-[#C05621] hover:bg-[#9C4221]' : 'bg-[#A0AEC0] cursor-not-allowed',
            )}
          >
            Send request
          </button>
        </>
      }
    >
      <div className="p-5 flex flex-col gap-3">
        <p className="text-[13px] text-[#4A5568]">
          What should the club change in <strong className="text-[#181c1e]">{subject}</strong>?
        </p>
        {fields && fields.length > 0 && (
          <label className="flex flex-col gap-1 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
            Field
            <select
              value={field ?? ''}
              onChange={(e) => setField(e.target.value || null)}
              className="rounded-md border border-[#E2E8F0] px-3 py-2 text-[13px] font-normal normal-case tracking-normal text-text-primary focus:outline-none focus:border-[#103633]"
            >
              {fields.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
          </label>
        )}
        <textarea
          autoFocus
          rows={4}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="e.g. Please get a second quotation, the unit price is above the usual range."
          className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-[13px] focus:outline-none focus:border-[#103633] focus:ring-1 focus:ring-[#103633] resize-none"
        />
      </div>
    </Modal>
  );
}

/**
 * A reviewed value. Hovering it shows "Request change" (Chairman, open review);
 * an open request on it is shown under the value as a Chairman note.
 */
export function RequestableField({
  label,
  children,
  mono,
  request,
  changed,
  canRequest,
  onRequest,
  onUndo,
  className,
}: {
  label: string;
  children: React.ReactNode;
  mono?: boolean;
  request?: { reviewItemId: string; comment: string };
  changed?: boolean;
  canRequest: boolean;
  onRequest: () => void;
  onUndo?: (reviewItemId: string) => void;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'group relative rounded-md border px-3.5 py-3 transition-colors',
        request ? 'border-[#F6AD55] bg-[#FFFAF0]' : 'border-[#EDF2F7] bg-[#FAFCFC]',
        canRequest && !request && 'hover:border-[#F6AD55]',
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">{label}</p>
        <span className="flex items-center gap-1.5">
          {changed && (
            <span className="rounded border border-[#90CDF4] bg-[#EBF8FF] px-1.5 py-px text-[9px] font-bold uppercase text-[#2B6CB0]">Changed</span>
          )}
          {request && (
            <span className="rounded border border-[#F6AD55] bg-[#FEEBC8] px-1.5 py-px text-[9px] font-bold uppercase text-[#9C4221]">
              Change requested
            </span>
          )}
          {canRequest && !request && (
            <button
              type="button"
              onClick={onRequest}
              className="opacity-0 group-hover:opacity-100 flex items-center gap-1 rounded-md border border-[#F6E05E] bg-[#FFFBEB] px-2 py-0.5 text-[11px] font-semibold text-[#B7791F] hover:bg-[#FEF3C7] transition-opacity"
            >
              <Pencil size={11} /> Request Change
            </button>
          )}
        </span>
      </div>
      <div className={cn('mt-1 text-[13px] font-semibold text-text-primary', mono && 'font-mono text-[#2F855A]')}>{children}</div>
      {request && (
        <div className="mt-2 flex items-start justify-between gap-2 rounded border border-[#FBD38D] bg-white px-2.5 py-1.5 text-[12px] text-[#744210]">
          <span>
            <strong>Chairman note:</strong> {request.comment}
          </span>
          {canRequest && onUndo && (
            <button type="button" onClick={() => onUndo(request.reviewItemId)} className="shrink-0 text-[11px] font-semibold text-[#718096] hover:text-[#C53030]">
              Cancel request
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** Comments of one reviewed object: the Chairman's requests and the replies, with a reply box. */
export function CommentsDialog({
  subject,
  comments,
  canReply,
  onReply,
  onClose,
}: {
  subject: string;
  comments: Array<{ id: string; author: string; message: string; createdAt: string }>;
  canReply: boolean;
  onReply: (message: string) => void;
  onClose: () => void;
}) {
  const [message, setMessage] = useState('');
  return (
    <Modal title={`Comments: ${subject}`} onClose={onClose} width="max-w-lg">
      <div className="p-5 flex flex-col gap-3">
        {comments.length === 0 && <p className="text-[13px] text-text-muted">No comment yet.</p>}
        {comments.map((c) => (
          <div key={c.id} className="rounded-md border border-[#EDF2F7] bg-[#FAFCFC] px-3 py-2">
            <p className="flex items-center justify-between text-[11px] text-text-muted">
              <span className="font-semibold text-text-primary">{c.author}</span>
              {new Date(c.createdAt).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
            </p>
            <p className="mt-1 text-[13px] text-[#2D3748] whitespace-pre-wrap">{c.message}</p>
          </div>
        ))}
        {canReply && (
          <div className="flex items-end gap-2">
            <textarea
              rows={2}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Write a reply…"
              className="flex-1 rounded-md border border-[#E2E8F0] px-3 py-2 text-[13px] focus:outline-none focus:border-[#103633] resize-none"
            />
            <button
              type="button"
              disabled={!message.trim()}
              onClick={() => {
                onReply(message.trim());
                setMessage('');
              }}
              className="px-4 py-2 text-[12px] font-bold text-white bg-[#103633] rounded-md hover:bg-[#164844] disabled:bg-[#A0AEC0]"
            >
              Send
            </button>
          </div>
        )}
      </div>
    </Modal>
  );
}

export function ConfirmDialog({
  title,
  message,
  confirmLabel,
  danger,
  onCancel,
  onConfirm,
}: {
  title: string;
  message: React.ReactNode;
  confirmLabel: string;
  danger?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal
      title={title}
      onClose={onCancel}
      footer={
        <>
          <span className="flex-1" />
          <button type="button" onClick={onCancel} className="px-4 py-2 text-[12px] font-medium text-[#718096] border border-[#E2E8F0] rounded-md hover:bg-white">
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={cn('px-4 py-2 text-[12px] font-bold text-white rounded-md', danger ? 'bg-[#C53030] hover:bg-[#9B2C2C]' : 'bg-[#103633] hover:bg-[#164844]')}
          >
            {confirmLabel}
          </button>
        </>
      }
    >
      <div className="p-5 text-[13px] text-[#4A5568]">{message}</div>
    </Modal>
  );
}
