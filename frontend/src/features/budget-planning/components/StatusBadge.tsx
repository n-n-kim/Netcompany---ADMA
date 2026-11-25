import { cn } from '@/lib/utils';
import type { PlanStatus } from '../types';

interface StatusBadgeProps {
  status: PlanStatus;
  className?: string;
}

const STATUS_CONFIG: Record<
  PlanStatus,
  { label: string; className: string }
> = {
  DRAFT: {
    label: 'DRAFT',
    className: 'bg-[#EDF2F7] text-[#4A5568] border border-[#CBD5E0]',
  },
  ACTIVE: {
    label: 'ACTIVE',
    className: 'bg-[#F0FFF4] text-[#276749] border border-[#9AE6B4]',
  },
  PLANNED: {
    label: 'PLANNED',
    className: 'bg-[#EBF8FF] text-[#2B6CB0] border border-[#90CDF4]',
  },
  READY: {
    label: 'READY',
    className: 'bg-[#FFF9E6] text-[#744210] border border-[#F6D860]',
  },
  SUBMITTED: {
    label: 'SUBMITTED',
    className: 'bg-[#FAF5FF] text-[#553C9A] border border-[#D6BCFA]',
  },
  CHANGES_REQUESTED: {
    label: 'CHANGES REQUESTED',
    className: 'bg-[#FFFAF0] text-[#9C4221] border border-[#FBD38D]',
  },
  APPROVED: {
    label: 'APPROVED',
    className: 'bg-[#F0FFF4] text-[#276749] border border-[#9AE6B4]',
  },
  OPERATING: {
    label: 'OPERATING',
    className: 'bg-[#EBF8FF] text-[#2B6CB0] border border-[#90CDF4]',
  },
  CLOSED: {
    label: 'CLOSED',
    className: 'bg-[#EDF2F7] text-[#4A5568] border border-[#CBD5E0]',
  },
  REJECTED: {
    label: 'REJECTED',
    className: 'bg-[#FFF5F5] text-[#9B2C2C] border border-[#FEB2B2]',
  },
};

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const config = STATUS_CONFIG[status] ?? STATUS_CONFIG.DRAFT;
  return (
    <span
      className={cn(
        'inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold tracking-widest uppercase',
        config.className,
        className,
      )}
    >
      {config.label}
    </span>
  );
}
