import { useQuery } from '@tanstack/react-query';
import { cn } from '@/lib/utils';
import type { FiscalYear } from '@/types/planning';
import { formatDate, formatVnd } from '@/utils/format';
import { fiscalYearApi, fiscalYearKeys } from '../api/fiscal-year.api';

type Kind = 'Budget plan' | 'Adjustment' | 'Ad-hoc';
interface Row {
  id: string;
  club: string;
  ref: string;
  kind: Kind;
  approvedAt: string | null;
  amount: number;
}

/**
 * What the year has handed out, from approved rounds only:
 * - a plan's first approved round counts its whole total,
 * - each later approved round (resubmit / adjustment) counts the change vs the previous approved total,
 * - an approved ad-hoc request counts its total.
 */
async function loadAllocation(fiscalYearId: string): Promise<Row[]> {
  const [planRounds, adhocRounds, clubs] = await Promise.all([
    fiscalYearApi.approvedRounds(fiscalYearId, 'PLAN'),
    fiscalYearApi.approvedRounds(fiscalYearId, 'ADHOC'),
    fiscalYearApi.clubs(),
  ]);
  const [plans, adhocs] = await Promise.all([
    fiscalYearApi.plans([...new Set(planRounds.map((r) => r.budgetPlanId!).filter(Boolean))]),
    fiscalYearApi.adhocs([...new Set(adhocRounds.map((r) => r.adhocRequestId!).filter(Boolean))]),
  ]);
  const clubName = new Map(clubs.map((c) => [c.id, c.name]));
  const planById = new Map(plans.map((p) => [p.id, p]));
  const adhocById = new Map(adhocs.map((a) => [a.id, a]));

  const rows: Row[] = [];
  const byPlan = new Map<string, typeof planRounds>();
  for (const r of planRounds) {
    if (!r.budgetPlanId) continue;
    byPlan.set(r.budgetPlanId, [...(byPlan.get(r.budgetPlanId) ?? []), r]);
  }
  for (const [planId, rounds] of byPlan) {
    const plan = planById.get(planId);
    let previous: number | null = null;
    for (const r of [...rounds].sort((a, b) => a.sequenceNo - b.sequenceNo)) {
      rows.push({
        id: r.id,
        club: clubName.get(plan?.clubId ?? '') ?? '—',
        ref: plan?.code ?? '—',
        kind: previous === null ? 'Budget plan' : 'Adjustment',
        approvedAt: r.reviewedAt,
        amount: previous === null ? r.snapshotTotal : r.snapshotTotal - previous,
      });
      previous = r.snapshotTotal;
    }
  }
  for (const r of adhocRounds) {
    const a = adhocById.get(r.adhocRequestId ?? '');
    rows.push({
      id: r.id,
      club: clubName.get(a?.clubId ?? '') ?? '—',
      ref: a ? `${a.code} · ${a.title}` : '—',
      kind: 'Ad-hoc',
      approvedAt: r.reviewedAt,
      amount: r.snapshotTotal,
    });
  }
  return rows.sort((a, b) => (b.approvedAt ?? '').localeCompare(a.approvedAt ?? ''));
}

const KIND_STYLE: Record<Kind, string> = {
  'Budget plan': 'bg-[#EEF5F4] text-[#164844]',
  Adjustment: 'bg-amber-50 text-amber-700',
  'Ad-hoc': 'bg-sky-50 text-sky-700',
};

export function BudgetAllocation({ fiscalYear }: { fiscalYear: FiscalYear }) {
  const q = useQuery({
    queryKey: fiscalYearKeys.allocation(fiscalYear.id),
    queryFn: () => loadAllocation(fiscalYear.id),
  });
  const rows = q.data ?? [];
  const allocated = rows.reduce((s, r) => s + r.amount, 0);
  const pool = Number(fiscalYear.targetBudgetPool ?? 0);
  const remaining = pool - allocated;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Budget pool', value: pool, tone: 'text-text-primary' },
          { label: 'Allocated', value: allocated, tone: 'text-[#164844]' },
          {
            label: 'Remaining',
            value: remaining,
            tone: remaining < 0 ? 'text-red-600' : 'text-text-primary',
          },
        ].map((s) => (
          <div
            key={s.label}
            className="rounded-xl border border-border-default bg-white px-5 py-4 shadow-sm"
          >
            <p className="text-[11px] font-semibold tracking-wider text-text-muted uppercase">
              {s.label}
            </p>
            <p className={cn('mt-1 text-xl font-bold tabular-nums', s.tone)}>
              {formatVnd(s.value)} ₫
            </p>
          </div>
        ))}
      </div>

      <div className="overflow-hidden rounded-xl border border-border-default bg-white shadow-sm">
        {q.isLoading ? (
          <p className="px-5 py-8 text-center text-sm text-text-muted">Loading…</p>
        ) : q.isError ? (
          <p className="px-5 py-8 text-center text-sm text-red-600">
            Could not load the allocation.
          </p>
        ) : !rows.length ? (
          <p className="px-5 py-8 text-center text-sm text-text-muted">
            Nothing approved yet for FY{fiscalYear.year}.
          </p>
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
                <tr key={r.id} className="border-b border-border-subtle last:border-b-0">
                  <td className="px-5 py-3 font-medium text-text-primary">{r.club}</td>
                  <td className="max-w-[260px] truncate px-3 py-3 text-text-secondary">{r.ref}</td>
                  <td className="px-3 py-3">
                    <span
                      className={cn(
                        'rounded px-2 py-0.5 text-[11px] font-semibold',
                        KIND_STYLE[r.kind],
                      )}
                    >
                      {r.kind}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-text-secondary">{formatDate(r.approvedAt)}</td>
                  <td
                    className={cn(
                      'px-5 py-3 text-right font-semibold tabular-nums',
                      r.kind === 'Adjustment' && r.amount < 0
                        ? 'text-red-600'
                        : 'text-text-primary',
                    )}
                  >
                    {r.kind === 'Adjustment' && r.amount > 0 ? '+' : ''}
                    {formatVnd(r.amount)} ₫
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
