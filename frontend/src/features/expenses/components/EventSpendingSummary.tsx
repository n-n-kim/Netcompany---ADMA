import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useEventSpendingSummary } from '@/features/expenses/hooks/useExpenses';
import type { EventSpendingStatus } from '@/features/expenses/types';
import { useAuthStore } from '@/stores/useAuthStore';
import { formatVnd } from '@/utils/format';

const statusStyle: Record<EventSpendingStatus, { label: string; className: string }> = {
  NOT_SPENT: { label: 'Not spent', className: 'bg-slate-100 text-slate-600' },
  AVAILABLE: { label: 'Still available', className: 'bg-blue-50 text-blue-700' },
  FULLY_SPENT: { label: 'Fully spent', className: 'bg-emerald-50 text-emerald-700' },
  OVER_BUDGET: { label: 'Over budget', className: 'bg-red-50 text-red-700' },
  UNPLANNED: { label: 'Unplanned', className: 'bg-amber-50 text-amber-800' },
};

export function EventSpendingSummary() {
  const role = useAuthStore((state) => state.user?.roleName);
  const visible = role === 'CHAIRMAN' || role === 'CLUB_OWNER';
  const query = useEventSpendingSummary(visible);
  const items = query.data ?? [];
  const showClub = role === 'CHAIRMAN';
  const plannedItems = items.filter((item) => item.budgetPlanItemId !== null);
  const unplannedItems = items.filter((item) => item.budgetPlanItemId === null);
  const totals = plannedItems.reduce(
    (summary, item) => ({
      budget: summary.budget + Number(item.budgetAmount),
      spent: summary.spent + Number(item.spentAmount),
      spentItems: summary.spentItems + (Number(item.spentAmount) > 0 ? 1 : 0),
    }),
    { budget: 0, spent: 0, spentItems: 0 },
  );
  const unplannedAmount = unplannedItems.reduce(
    (total, item) => total + Number(item.spentAmount),
    0,
  );
  const spentPercent = totals.budget > 0
    ? Math.min(100, Math.round((totals.spent / totals.budget) * 100))
    : 0;

  if (!visible) return null;

  return (
    <Card className="gap-0 rounded-lg py-0">
      <CardHeader className="border-b px-5 py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="text-base">Event Spending Summary</CardTitle>
            <p className="mt-1 text-xs text-text-muted">
              Planned event items, approved spending and unplanned expenses.
            </p>
          </div>
          {!query.isLoading && !query.isError && items.length > 0 && (
            <div className="flex flex-wrap items-center gap-5 text-xs">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-text-muted">Items spent</p>
                <p className="mt-0.5 font-semibold">
                  <span className="text-base">{totals.spentItems}</span>
                  <span className="text-text-muted"> / {plannedItems.length} planned items</span>
                </p>
              </div>
              <div className="min-w-52">
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-text-muted">Amount spent</p>
                    <p className="mt-0.5 font-semibold">
                      <span className="font-mono text-sm">{formatVnd(totals.spent)}</span>
                      <span className="font-mono text-text-muted"> / {formatVnd(totals.budget)} VND</span>
                    </p>
                  </div>
                  <span className="font-semibold text-pine-700">{spentPercent}%</span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-pine-700" style={{ width: `${spentPercent}%` }} />
                </div>
              </div>
              {unplannedItems.length > 0 && (
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-amber-700">Unplanned</p>
                  <p className="mt-0.5 font-semibold text-amber-800">
                    <span className="text-base">{unplannedItems.length}</span>
                    <span> {unplannedItems.length === 1 ? 'item' : 'items'}</span>
                    <span className="ml-2 font-mono text-xs">{formatVnd(unplannedAmount)} VND</span>
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </CardHeader>
      <CardContent className="p-0">
        {query.isLoading ? (
          <div className="space-y-2 p-4">
            {[1, 2, 3].map((key) => <div key={key} className="h-9 animate-pulse rounded bg-slate-100" />)}
          </div>
        ) : query.isError ? (
          <div className="p-5 text-center text-sm text-red-700">
            Failed to load event spending summary.
          </div>
        ) : !items.length ? (
          <div className="p-5 text-center text-sm text-text-muted">
            No approved event budget items are available.
          </div>
        ) : (
          <div className="max-h-80 overflow-auto">
            <table className="w-full min-w-[720px] text-left text-xs">
              <thead className="sticky top-0 bg-slate-50 text-[10px] uppercase tracking-wide text-text-muted">
                <tr className="border-b">
                  {showClub && <th className="px-4 py-2">Club</th>}
                  <th className="px-4 py-2">Event</th>
                  <th className="px-4 py-2">Item</th>
                  <th className="px-4 py-2 text-right">Budget</th>
                  <th className="px-4 py-2 text-right">Spent</th>
                  <th className="px-4 py-2 text-right">Remaining</th>
                  <th className="px-4 py-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => {
                  const status = statusStyle[item.status];
                  return (
                    <tr key={item.id} className={`border-b last:border-0 ${item.status === 'UNPLANNED' ? 'bg-amber-50/40' : ''}`}>
                      {showClub && <td className="px-4 py-2 font-medium">{item.clubName}</td>}
                      <td className="max-w-44 px-4 py-2">
                        <p className="truncate">{item.eventName}</p>
                        {item.invoiceNumber && <p className="mt-0.5 text-[10px] text-text-muted">{item.invoiceNumber}</p>}
                      </td>
                      <td className="px-4 py-2">
                        <span className="font-medium">{item.itemName}</span>
                        <span className="ml-1 text-text-muted">· {item.unit}</span>
                      </td>
                      <Money value={item.budgetAmount} />
                      <Money value={item.spentAmount} />
                      <Money value={item.remainingAmount} />
                      <td className="px-4 py-2">
                        <span className={`inline-flex rounded-md px-2 py-0.5 text-[10px] font-semibold ${status.className}`}>
                          {status.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function Money({ value }: { value: string | null }) {
  return <td className="px-4 py-2 text-right font-mono font-medium">{value === null ? '—' : formatVnd(Number(value))}</td>;
}
