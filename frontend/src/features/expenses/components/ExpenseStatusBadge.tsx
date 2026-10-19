import { cn } from '@/lib/utils';
import type { ExpenseStatus } from '../types';

const labels: Record<ExpenseStatus, string> = {
  DRAFT: 'Draft',
  PENDING_REVIEW: 'Pending Review',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
};

const colors: Record<ExpenseStatus, string> = {
  DRAFT: 'border-slate-300 bg-slate-100 text-slate-700',
  PENDING_REVIEW: 'border-amber-300 bg-amber-50 text-amber-800',
  APPROVED: 'border-emerald-300 bg-emerald-50 text-emerald-800',
  REJECTED: 'border-red-300 bg-red-50 text-red-700',
};

export function ExpenseStatusBadge({ status }: { status: ExpenseStatus }) {
  return (
    <span className={cn('inline-flex rounded-md border px-2 py-0.5 text-[11px] font-semibold', colors[status])}>
      {labels[status]}
    </span>
  );
}

export function AllocationBadge({ unplanned }: { unplanned: boolean }) {
  return (
    <span
      className={cn(
        'inline-flex rounded-md border px-2 py-0.5 text-[11px] font-semibold',
        unplanned
          ? 'border-orange-300 bg-orange-50 text-orange-800'
          : 'border-blue-200 bg-blue-50 text-blue-700',
      )}
    >
      {unplanned ? 'Unplanned' : 'Planned'}
    </span>
  );
}
