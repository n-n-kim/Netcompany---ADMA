import { useEffect, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { cn } from '@/lib/utils';
import { PaginationBar } from '@/components/common/kit';
import type { FiscalYear } from '@/types/planning';
import { formatDate, formatVnd } from '@/utils/format';
import { fiscalYearApi, fiscalYearKeys, type AllocationRow } from '../api/fiscal-year.api';

const KIND: Record<AllocationRow['kind'], { label: string; style: string }> = {
  PLAN: { label: 'Budget plan', style: 'bg-[#EEF5F4] text-[#164844]' },
  ADJUSTMENT: { label: 'Adjustment', style: 'bg-amber-50 text-amber-700' },
  ADHOC: { label: 'Ad-hoc', style: 'bg-sky-50 text-sky-700' },
};

/** What the year has handed out (approved rounds only), computed and paged on the server. */
export function BudgetAllocation({ fiscalYear }: { fiscalYear: FiscalYear }) {
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [fiscalYear.id]);
  const q = useQuery({
    queryKey: fiscalYearKeys.allocation(fiscalYear.id, page),
    queryFn: () => fiscalYearApi.allocation(fiscalYear.id, page),
    placeholderData: keepPreviousData,
  });
  const rows = q.data?.rows ?? [];

  // names of the rows of this page only (the endpoint returns ids)
  const clubs = useQuery({ queryKey: [...fiscalYearKeys.all, 'clubs'], queryFn: fiscalYearApi.clubs, staleTime: 5 * 60_000 });
  const planIds = [...new Set(rows.map((r) => r.budgetPlanId).filter((x): x is string => Boolean(x)))];
  const adhocIds = [...new Set(rows.map((r) => r.adhocRequestId).filter((x): x is string => Boolean(x)))];
  const plans = useQuery({ queryKey: [...fiscalYearKeys.all, 'plans', planIds], queryFn: () => fiscalYearApi.plans(planIds), enabled: planIds.length > 0 });
  const adhocs = useQuery({ queryKey: [...fiscalYearKeys.all, 'adhocs', adhocIds], queryFn: () => fiscalYearApi.adhocs(adhocIds), enabled: adhocIds.length > 0 });
  const clubName = new Map((clubs.data ?? []).map((c) => [c.id, c.name]));
  const planCode = new Map((plans.data ?? []).map((p) => [p.id, p.code]));
  const adhocRef = new Map((adhocs.data ?? []).map((a) => [a.id, `${a.code} · ${a.title}`]));

  const pool = q.data?.summary.pool ?? Number(fiscalYear.targetBudgetPool ?? 0);
  const allocated = q.data?.summary.allocated ?? 0;
  const remaining = q.data?.summary.remaining ?? pool;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Budget pool', value: pool, tone: 'text-text-primary' },
          { label: 'Allocated', value: allocated, tone: 'text-[#164844]' },
          { label: 'Remaining', value: remaining, tone: remaining < 0 ? 'text-red-600' : 'text-text-primary' },
        ].map((s) => (
          <div key={s.label} className="rounded-xl border border-border-default bg-white px-5 py-4 shadow-sm">
            <p className="text-[11px] font-semibold tracking-wider text-text-muted uppercase">{s.label}</p>
            <p className={cn('mt-1 text-xl font-bold tabular-nums', s.tone)}>{formatVnd(s.value)} ₫</p>
          </div>
        ))}
      </div>

      <div className="overflow-hidden rounded-xl border border-border-default bg-white shadow-sm">
        {q.isLoading ? (
          <p className="px-5 py-8 text-center text-sm text-text-muted">Loading…</p>
        ) : q.isError ? (
          <p className="px-5 py-8 text-center text-sm text-red-600">Could not load the allocation.</p>
        ) : !rows.length ? (
          <p className="px-5 py-8 text-center text-sm text-text-muted">Nothing approved yet for FY{fiscalYear.year}.</p>
        ) : (
          <table className="w-full text-[13px]">
            <thead>
              <tr className="border-b border-border-subtle text-left text-[11px] font-semibold tracking-wider text-text-muted uppercase">
                <th className="px-5 py-3">Club</th>
                <th className="px-3 py-3">Plan</th>
                <th className="px-3 py-3">Type</th>
                <th className="px-3 py-3">Approved</th>
                <th className="px-5 py-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.submissionId} className="border-b border-border-subtle last:border-b-0">
                  <td className="px-5 py-3 font-medium text-text-primary">{clubName.get(r.clubId) ?? '—'}</td>
                  <td className="max-w-[260px] truncate px-3 py-3 text-text-secondary">
                    {(r.budgetPlanId ? planCode.get(r.budgetPlanId) : adhocRef.get(r.adhocRequestId ?? '')) ?? '—'}
                  </td>
                  <td className="px-3 py-3">
                    <span className={cn('rounded px-2 py-0.5 text-[11px] font-semibold', KIND[r.kind].style)}>{KIND[r.kind].label}</span>
                  </td>
                  <td className="px-3 py-3 text-text-secondary">{formatDate(r.approvedAt)}</td>
                  <td
                    className={cn(
                      'px-5 py-3 text-right font-semibold tabular-nums',
                      r.kind === 'ADJUSTMENT' && r.amount < 0 ? 'text-red-600' : 'text-text-primary',
                    )}
                  >
                    {r.kind === 'ADJUSTMENT' && r.amount > 0 ? '+' : ''}
                    {formatVnd(r.amount)} ₫
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {q.data && q.data.pagination.total > 0 && <PaginationBar pagination={q.data.pagination} noun="records" onPageChange={setPage} />}
      </div>
    </div>
  );
}
