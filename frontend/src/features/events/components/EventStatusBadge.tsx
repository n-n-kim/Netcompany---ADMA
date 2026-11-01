import { cn } from '@/lib/utils';
import type { EventStatus } from '../types';

const config: Record<EventStatus, { label: string; className: string }> = {
  DRAFT: { label: 'Draft', className: 'border-slate-300 bg-slate-50 text-slate-700' },
  PENDING_REVIEW: {
    label: 'Pending review',
    className: 'border-amber-300 bg-amber-50 text-amber-800',
  },
  CHANGE_REQUESTED: {
    label: 'Change requested',
    className: 'border-red-300 bg-red-50 text-red-700',
  },
  APPROVED: { label: 'Approved', className: 'border-emerald-300 bg-emerald-50 text-emerald-700' },
  SCHEDULED: { label: 'Scheduled', className: 'border-blue-300 bg-blue-50 text-blue-700' },
};

export function EventStatusBadge({
  status,
  className,
}: {
  status: EventStatus;
  className?: string;
}) {
  const item = config[status];
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-bold tracking-[0.04em] uppercase',
        item.className,
        className,
      )}
    >
      {item.label}
    </span>
  );
}
