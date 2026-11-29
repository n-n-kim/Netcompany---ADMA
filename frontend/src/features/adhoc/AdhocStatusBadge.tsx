import { cn } from '@/lib/utils';
import type { AdhocStatus } from './api';

const STYLE: Record<AdhocStatus, { label: string; className: string }> = {
  DRAFT: { label: 'Draft', className: 'bg-[#EDF2F7] text-[#4A5568] border-[#CBD5E0]' },
  SUBMITTED: {
    label: 'Waiting for review',
    className: 'bg-[#EBF8FF] text-[#2B6CB0] border-[#90CDF4]',
  },
  CHANGES_REQUESTED: {
    label: 'Changes requested',
    className: 'bg-[#FFFAF0] text-[#C05621] border-[#F6AD55]',
  },
  APPROVED: { label: 'Approved', className: 'bg-[#F0FFF4] text-[#276749] border-[#9AE6B4]' },
  REJECTED: { label: 'Rejected', className: 'bg-[#FFF5F5] text-[#C53030] border-[#FEB2B2]' },
};

export const ADHOC_STATUSES = Object.keys(STYLE) as AdhocStatus[];
export const adhocStatusLabel = (s: AdhocStatus) => STYLE[s].label;

export function AdhocStatusBadge({
  status,
  className,
}: {
  status: AdhocStatus;
  className?: string;
}) {
  const s = STYLE[status];
  return (
    <span
      className={cn(
        'inline-flex items-center rounded border px-2 py-0.5 text-[10px] font-bold tracking-wider whitespace-nowrap uppercase',
        s.className,
        className,
      )}
    >
      {s.label}
    </span>
  );
}
