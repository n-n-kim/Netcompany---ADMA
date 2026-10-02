import type { BudgetPlanStatus } from '../types';
import { statusLabel } from '../utils';

const styles: Record<BudgetPlanStatus, string> = {
  DRAFT: 'border-slate-300 bg-slate-50 text-slate-600',
  SUBMITTED: 'border-pine-700 bg-pine-50 text-pine-800',
  CHANGES_REQUESTED: 'border-amber-500 bg-amber-50 text-amber-700',
  APPROVED: 'border-emerald-700 bg-emerald-50 text-emerald-800',
  REJECTED: 'border-red-500 bg-red-50 text-red-700',
};

export function BudgetPlanStatusBadge({ status }: { status: BudgetPlanStatus }) {
  return (
    <span
      className={`inline-flex rounded-[4px] border px-2 py-1 text-[10px] font-bold tracking-[0.05em] uppercase ${styles[status]}`}
    >
      {statusLabel(status)}
    </span>
  );
}
