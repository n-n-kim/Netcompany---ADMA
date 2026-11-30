import { useState } from 'react';
import { Link } from 'react-router';
import { AlertTriangle, ChevronLeft, ChevronRight, Inbox, Loader2, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Pagination } from '@/types/planning';

/* Small building blocks shared by the planning and review screens. */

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

export function ProgressBar({ value, className, tone = 'green' }: { value: number; className?: string; tone?: 'green' | 'amber' | 'red' }) {
  const barColor = tone === 'green' ? 'bg-[#2F855A]' : tone === 'red' ? 'bg-[#E53E3E]' : 'bg-[#D69E2E]';
  return (
    <div className={cn('h-1.5 rounded-full bg-[#E2E8F0] overflow-hidden', className)}>
      <div
        className={cn('h-full rounded-full transition-all', barColor)}
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  );
}

const PILL_TONES = {
  gray: 'bg-[#EDF2F7] text-[#4A5568] border-[#E2E8F0]',
  amber: 'bg-[#FFFAEB] text-[#B7791F] border-[#F6E05E]',
  blue: 'bg-[#EBF8FF] text-[#2B6CB0] border-[#BEE3F8]',
  red: 'bg-[#FFF5F5] text-[#C53030] border-[#FEB2B2]',
  green: 'bg-[#F0FFF4] text-[#276749] border-[#9AE6B4]',
  dark: 'bg-[#2D3748] text-white border-[#2D3748]',
  purple: 'bg-[#FAF5FF] text-[#6B46C1] border-[#D6BCFA]',
} as const;
export type PillTone = keyof typeof PILL_TONES;

export function Pill({ tone, children, className }: { tone: PillTone; children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-bold uppercase tracking-wider whitespace-nowrap',
        PILL_TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function LoadingBlock({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-[13px] text-text-muted">
      <Loader2 size={16} className="animate-spin" /> {label}
    </div>
  );
}

export function ErrorBlock({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center gap-2 py-12 text-center">
      <AlertTriangle size={20} className="text-[#C53030]" />
      <p className="text-[13px] text-[#C53030]">{message}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="text-[12px] font-semibold text-[#103633] underline">
          Try again
        </button>
      )}
    </div>
  );
}

export function EmptyBlock({ title, hint, action }: { title: string; hint?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 py-12 text-center">
      <Inbox size={22} className="text-[#A0AEC0]" />
      <p className="text-[13px] font-semibold text-text-primary">{title}</p>
      {hint && <p className="text-[12px] text-text-muted max-w-md">{hint}</p>}
      {action}
    </div>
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
}: {
  title: string;
  icon?: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  width?: string;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[2px] p-4" onClick={onClose}>
      <div className={cn('w-full bg-white rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]', width)} onClick={(e) => e.stopPropagation()}>
        <div className="px-5 py-3.5 flex items-center justify-between bg-[#FAFCFC] border-b border-[#EDF2F7]">
          <div className="flex items-center gap-2.5">
            {icon}
            <h3 className="text-[15px] font-bold text-[#181c1e]">{title}</h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded text-[#718096] hover:text-[#181c1e]">
            <X size={16} />
          </button>
        </div>
        <div className="overflow-y-auto">{children}</div>
        {footer && <div className="px-5 py-3 border-t border-[#EDF2F7] bg-[#FAFCFC] flex items-center gap-2">{footer}</div>}
      </div>
    </div>
  );
}

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'outline' | 'danger' | 'warning' | 'ghost';
  size?: 'sm' | 'md';
}) {
  return (
    <button
      type="button"
      {...props}
      className={cn(
        'inline-flex items-center justify-center gap-1.5 rounded-md font-semibold transition-colors whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-50',
        size === 'sm' ? 'px-2.5 py-1.5 text-[12px]' : 'px-3.5 py-2 text-[13px]',
        variant === 'primary' && 'bg-[#103633] text-white hover:bg-[#164844] disabled:hover:bg-[#103633]',
        variant === 'outline' && 'border border-[#CBD5E0] bg-white text-text-primary hover:bg-[#F7FAFA]',
        variant === 'danger' && 'border border-[#FEB2B2] bg-[#FFF5F5] text-[#C53030] hover:bg-[#FED7D7]',
        variant === 'warning' && 'border border-[#FBD38D] bg-[#FFFAF0] text-[#9C4221] hover:bg-[#FEEBC8]',
        variant === 'ghost' && 'text-text-muted hover:text-text-primary hover:bg-[#EDF2F7]',
        className,
      )}
    />
  );
}

export function ConfirmDialog({
  title,
  message,
  confirmLabel,
  danger,
  busy,
  requireNote,
  notePlaceholder,
  onCancel,
  onConfirm,
}: {
  title: string;
  message: React.ReactNode;
  confirmLabel: string;
  danger?: boolean;
  busy?: boolean;
  /** show a textarea; 'required' blocks confirm until filled */
  requireNote?: 'optional' | 'required';
  notePlaceholder?: string;
  onCancel: () => void;
  onConfirm: (note: string) => void;
}) {
  const [note, setNote] = useState('');
  const blocked = requireNote === 'required' && !note.trim();
  return (
    <Modal
      title={title}
      onClose={onCancel}
      footer={
        <>
          <span className="flex-1" />
          <Button variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button
            variant={danger ? 'danger' : 'primary'}
            disabled={busy || blocked}
            onClick={() => onConfirm(note.trim())}
            className={danger ? '!bg-[#C53030] !text-white !border-[#C53030]' : undefined}
          >
            {busy && <Loader2 size={13} className="animate-spin" />}
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="p-5 flex flex-col gap-3 text-[13px] text-[#4A5568]">
        <div>{message}</div>
        {requireNote && (
          <textarea
            autoFocus
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={notePlaceholder}
            className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-[13px] focus:outline-none focus:border-[#103633] resize-none"
          />
        )}
      </div>
    </Modal>
  );
}

function pageWindow(page: number, totalPages: number): Array<number | null> {
  const wanted = new Set([1, totalPages, page - 1, page, page + 1]);
  const pages = [...wanted].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
  const out: Array<number | null> = [];
  pages.forEach((p, i) => {
    if (i > 0 && p - pages[i - 1] > 1) out.push(null);
    out.push(p);
  });
  return out;
}

export function PaginationBar({
  pagination,
  noun,
  onPageChange,
}: {
  pagination: Pagination;
  noun: string;
  onPageChange: (page: number) => void;
}) {
  const { page, limit, total, totalPages } = pagination;
  if (total === 0) return null;
  const from = (page - 1) * limit + 1;
  const to = Math.min(total, page * limit);
  return (
    <div className="flex items-center justify-between px-4 py-3 border-t border-[#EDF2F7] text-[12px] text-text-muted">
      <span>
        Showing <b className="text-text-primary">{from}–{to}</b> of <b className="text-text-primary">{total}</b> {noun}
      </span>
      {(
        <div className="flex items-center gap-1">
          <button type="button" disabled={page <= 1} onClick={() => onPageChange(page - 1)} className="p-1.5 rounded border border-[#E2E8F0] disabled:opacity-40 disabled:cursor-not-allowed">
            <ChevronLeft size={13} />
          </button>
          {pageWindow(page, Math.max(1, totalPages)).map((p, i) =>
            p === null ? (
              <span key={`gap${i}`} className="px-1">…</span>
            ) : (
              <button
                key={p}
                type="button"
                onClick={() => onPageChange(p)}
                className={cn('min-w-7 px-2 py-1 rounded border text-[12px]', p === page ? 'bg-[#103633] text-white border-[#103633]' : 'border-[#E2E8F0] hover:bg-[#F7FAFA]')}
              >
                {p}
              </button>
            ),
          )}
          <button type="button" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)} className="p-1.5 rounded border border-[#E2E8F0] disabled:opacity-40 disabled:cursor-not-allowed">
            <ChevronRight size={13} />
          </button>
        </div>
      )}
    </div>
  );
}

/** Amount in VND with the ₫ sign, monospaced. */
export function Vnd({ amount, className }: { amount: number | null | undefined; className?: string }) {
  return (
    <span className={cn('tabular-nums', className)}>
      {new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 }).format(Number(amount ?? 0))} ₫
    </span>
  );
}

export const inputClass =
  'w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-[13px] text-text-primary focus:outline-none focus:border-[#103633] focus:ring-1 focus:ring-[#103633] disabled:bg-[#F7FAFA] disabled:text-text-muted';

export function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn('bg-white rounded-lg border border-[#EDF2F7] shadow-sm', className)}>{children}</div>;
}
