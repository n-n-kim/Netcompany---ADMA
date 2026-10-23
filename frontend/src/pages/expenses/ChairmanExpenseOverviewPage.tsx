import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { EventSpendingSummary, ExpenseSummaryCards } from '@/features/expenses/components';
import { useClubExpenseSummaries, useExpenseSummary } from '@/features/expenses';
import { formatVnd } from '@/utils/format';
import { LayoutGrid, List, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';

export default function ChairmanExpenseOverviewPage() {
  const summary = useExpenseSummary();
  const clubs = useClubExpenseSummaries();
  const [search, setSearch] = useState('');
  const [view, setView] = useState<'CARDS' | 'TABLE'>('CARDS');
  const filtered = useMemo(
    () => (clubs.data ?? []).filter((club) => club.clubName.toLowerCase().includes(search.toLowerCase())),
    [clubs.data, search],
  );

  return (
    <div className="mx-auto flex max-w-[1500px] flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs text-text-muted">Expense Tracking › Overview</p><h1 className="mt-1 text-2xl font-bold">Expense Tracking</h1><p className="mt-1 text-sm text-text-muted">Monitor approved budgets and official spending across all clubs.</p></div><Button variant="outline" render={<Link to="/expenses/reports" />}>Open Expense Report</Button></div>
      {summary.isLoading ? <div className="h-28 animate-pulse rounded-lg bg-slate-200" /> : <ExpenseSummaryCards summary={summary.data} />}
      <EventSpendingSummary />
      <Card className="gap-0 rounded-lg py-0">
        <CardHeader className="border-b px-5 py-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><CardTitle>Club Spending</CardTitle><p className="mt-1 text-xs text-text-muted">Approved Amount and Actual Spending are shown separately.</p></div><div className="flex items-center gap-2"><div className="relative"><Search className="absolute left-2.5 top-2 size-4 text-text-muted" /><Input className="w-64 pl-8" placeholder="Search club" value={search} onChange={(event) => setSearch(event.target.value)} /></div><div className="flex rounded-lg border p-0.5"><Button size="icon-sm" variant={view === 'CARDS' ? 'default' : 'ghost'} onClick={() => setView('CARDS')}><LayoutGrid /></Button><Button size="icon-sm" variant={view === 'TABLE' ? 'default' : 'ghost'} onClick={() => setView('TABLE')}><List /></Button></div></div></div></CardHeader>
        <CardContent className="p-5">
          {clubs.isLoading ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{[1, 2, 3].map((key) => <div key={key} className="h-52 animate-pulse rounded-lg bg-slate-100" />)}</div> : clubs.isError ? <div className="py-10 text-center text-sm text-red-700">Failed to load club spending.</div> : !filtered.length ? <div className="py-10 text-center text-sm text-text-muted">No approved expenses are available for this period.</div> : view === 'CARDS' ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{filtered.map((club) => {
              const exceeds = Number(club.actualSpending) > Number(club.approvedAmount);
              return <div key={club.clubId} className="rounded-lg border p-4"><div className="flex items-start justify-between gap-3"><div><h2 className="font-semibold">{club.clubName}</h2><p className="mt-1 text-xs text-text-muted">{club.budgetPlanTitle ?? 'No Approved Budget Plan'}</p></div>{exceeds && <span className="rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">Actual exceeds approved</span>}</div><div className="mt-4 grid grid-cols-2 gap-3"><Metric label="Approved Amount" value={club.approvedAmount} /><Metric label="Actual Spending" value={club.actualSpending} /><Metric label="Pending Review" value={club.pendingAmount} /><Metric label="Unplanned Spending" value={club.unplannedSpending} /></div><div className="mt-4 flex items-center justify-between border-t pt-3"><span className="text-xs text-text-muted">{club.approvedInvoices} approved invoices</span><Button size="sm" variant="outline" render={<Link to={`/expenses/clubs/${club.clubId}`} />}>View Details</Button></div></div>;
            })}</div>
          ) : (
            <div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-sm"><thead><tr className="border-b bg-slate-50 text-[11px] uppercase text-text-muted"><th className="px-3 py-2">Club</th><th className="px-3 py-2 text-right">Approved Amount</th><th className="px-3 py-2 text-right">Actual Spending</th><th className="px-3 py-2 text-right">Pending Review</th><th className="px-3 py-2 text-right">Unplanned Spending</th><th className="px-3 py-2">Invoices</th><th className="px-3 py-2">Action</th></tr></thead><tbody>{filtered.map((club) => <tr key={club.clubId} className="border-b"><td className="px-3 py-3 font-semibold">{club.clubName}</td><MoneyCell value={club.approvedAmount} /><MoneyCell value={club.actualSpending} /><MoneyCell value={club.pendingAmount} /><MoneyCell value={club.unplannedSpending} /><td className="px-3 py-3">{club.approvedInvoices}</td><td className="px-3 py-3"><Button size="sm" variant="outline" render={<Link to={`/expenses/clubs/${club.clubId}`} />}>View</Button></td></tr>)}</tbody></table></div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div><p className="text-[10px] font-semibold uppercase text-text-muted">{label}</p><p className="mt-1 font-mono text-sm font-semibold">{formatVnd(Number(value))} VND</p></div>;
}

function MoneyCell({ value }: { value: string }) {
  return <td className="cell-financial px-3 py-3">{formatVnd(Number(value))} VND</td>;
}
