import { useState } from 'react';
import { ChevronRight, MessageSquare, X } from 'lucide-react';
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

export function QueueStatusBadge({ status }: { status: PlanQueueStatus }) {
  const style = QUEUE_STYLE[status];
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

export function CommentCount({ count }: { count: number }) {
  return (
    <span className={cn('inline-flex items-center gap-1 text-[12px]', count ? 'text-[#2D3748]' : 'text-[#A0AEC0]')}>
      <MessageSquare size={13} />
      {count}
    </span>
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

/** Ask the club for a change: the reason becomes a comment on the item. */
export function RequestChangeDialog({
  subject,
  onCancel,
  onSubmit,
}: {
  subject: string;
  onCancel: () => void;
  onSubmit: (message: string) => void;
}) {
  const [message, setMessage] = useState('');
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
            onClick={() => onSubmit(message.trim())}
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
      <div className="p-5 flex flex-col gap-2">
        <p className="text-[13px] text-[#4A5568]">
          What should the club change in <strong className="text-[#181c1e]">{subject}</strong>?
        </p>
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
