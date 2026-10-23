import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { EventSpendingSummary, ExpenseSummaryCards, InvoiceTable } from '@/features/expenses/components';
import { useExpenses, useExpenseSummary, type ExpenseStatus } from '@/features/expenses';
import { useAuthStore } from '@/stores/useAuthStore';
import { Plus, RefreshCw, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router';
import ChairmanExpenseOverviewPage from './ChairmanExpenseOverviewPage';

const statuses: Array<{ label: string; value?: ExpenseStatus }> = [
  { label: 'All' },
  { label: 'Draft', value: 'DRAFT' },
  { label: 'Pending Review', value: 'PENDING_REVIEW' },
  { label: 'Approved', value: 'APPROVED' },
  { label: 'Rejected', value: 'REJECTED' },
];

export default function ExpenseOverviewPage() {
  const user = useAuthStore((state) => state.user);
  const role = user?.roleName;
  const isController = role === 'FINANCIAL_CONTROLLER';
  const isChairman = role === 'CHAIRMAN';
  const canCreate = role === 'CLUB_OWNER' || role === 'CONTRIBUTOR';
  const location = useLocation();
  const isAllInvoices = location.pathname === '/expenses/invoices';
  const isPendingQueue = location.pathname === '/expenses/review';
  const [status, setStatus] = useState<ExpenseStatus | undefined>(isController && !isAllInvoices ? 'PENDING_REVIEW' : undefined);
  const [scope, setScope] = useState<'ALL' | 'MY'>(role === 'CONTRIBUTOR' ? 'MY' : 'ALL');
  const [searchText, setSearchText] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [queueTab, setQueueTab] = useState<'ALL' | 'UNPLANNED' | 'WAITING'>('ALL');
  const [sort, setSort] = useState<'OLDEST' | 'NEWEST' | 'HIGHEST_AMOUNT' | 'CLUB'>('NEWEST');
  const summary = useExpenseSummary();
  const invoices = useExpenses({
    status,
    scope,
    search: search || undefined,
    page,
    limit: 10,
    allocation: queueTab === 'UNPLANNED' ? 'UNPLANNED' : 'ALL',
    waitingDays: queueTab === 'WAITING' ? 3 : undefined,
    sort,
  });
  const showProcessed = isController && location.pathname === '/expenses';
  const approvedProcessed = useExpenses({ status: 'APPROVED', page: 1, limit: 5, sort: 'NEWEST' }, showProcessed);
  const rejectedProcessed = useExpenses({ status: 'REJECTED', page: 1, limit: 5, sort: 'NEWEST' }, showProcessed);

  useEffect(() => {
    if (!isController) return;
    setStatus(isAllInvoices ? undefined : 'PENDING_REVIEW');
  }, [isAllInvoices, isController, isPendingQueue]);

  const title = isController
    ? isAllInvoices ? 'All Expense Invoices' : isPendingQueue ? 'Pending Invoice Review' : 'Expense Control Center'
    : isChairman ? 'Expense Tracking' : role === 'CONTRIBUTOR' ? 'My Expense Invoices' : 'Expense Tracking';
  const subtitle = isController
    ? 'Review submitted invoices and monitor official spending across all clubs.'
    : isChairman
      ? 'Monitor approved budgets and official spending across all clubs.'
      : role === 'CONTRIBUTOR'
        ? 'Create invoices and track the review status of your submissions.'
        : 'Track your club’s invoices and official spending.';
  const data = invoices.data?.data.invoices ?? [];
  const metadata = invoices.data?.metadata;

  if (isChairman) return <ChairmanExpenseOverviewPage />;

  return (
    <div className="mx-auto flex max-w-[1500px] flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs text-text-muted">Expense Tracking › Overview</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-text-primary">{title}</h1>
          <p className="mt-1 text-sm text-text-muted">{subtitle}</p>
        </div>
        {canCreate && (
          <Button size="lg" render={<Link to="/expenses/new" />}>
            <Plus /> Record Expense
          </Button>
        )}
      </div>

      {summary.isLoading ? (
        <div className="grid gap-4 md:grid-cols-4">
          {[1, 2, 3, 4].map((key) => <div key={key} className="h-28 animate-pulse rounded-lg bg-slate-200" />)}
        </div>
      ) : summary.isError ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Failed to load expense summary. <button className="font-semibold underline" onClick={() => summary.refetch()}>Retry</button>
        </div>
      ) : (
        <ExpenseSummaryCards summary={summary.data} />
      )}

      {role === 'CLUB_OWNER' && <EventSpendingSummary />}

      <Card className="gap-0 rounded-lg py-0">
        <CardHeader className="border-b px-5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle>{isController ? 'Pending Review' : 'Expense Invoices'}</CardTitle>
            {(role === 'CLUB_OWNER' || role === 'CONTRIBUTOR') && (
              <div className="flex rounded-lg border bg-slate-50 p-0.5">
                {role === 'CLUB_OWNER' && (
                  <button onClick={() => setScope('ALL')} className={`rounded-md px-3 py-1.5 text-xs font-medium ${scope === 'ALL' ? 'bg-white shadow-sm' : 'text-text-muted'}`}>
                    All Club Invoices
                  </button>
                )}
                <button onClick={() => setScope('MY')} className={`rounded-md px-3 py-1.5 text-xs font-medium ${scope === 'MY' ? 'bg-white shadow-sm' : 'text-text-muted'}`}>
                  My Invoices
                </button>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="flex flex-wrap gap-2 border-b px-5 py-3">
            {isController && !isAllInvoices ? ([['ALL', 'All Pending'], ['UNPLANNED', 'Contains Unplanned Items'], ['WAITING', 'Waiting Over 3 Days']] as const).map(([key, label]) => (
              <button key={key} onClick={() => { setQueueTab(key); setPage(1); }} className={`rounded-md px-3 py-1.5 text-xs font-semibold ${queueTab === key ? 'bg-pine-800 text-white' : 'bg-slate-100 text-text-secondary hover:bg-slate-200'}`}>{label}</button>
            )) : statuses.map((tab) => (
              <button
                key={tab.label}
                onClick={() => { setStatus(tab.value); setPage(1); }}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold ${status === tab.value ? 'bg-pine-800 text-white' : 'bg-slate-100 text-text-secondary hover:bg-slate-200'}`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <form
            className="flex flex-wrap gap-2 border-b bg-slate-50/60 px-5 py-3"
            onSubmit={(event) => { event.preventDefault(); setSearch(searchText.trim()); setPage(1); }}
          >
            <div className="relative min-w-64 flex-1">
              <Search className="absolute left-2.5 top-2 size-4 text-text-muted" />
              <Input value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder="Search invoice number or vendor" className="pl-8" />
            </div>
            <Button type="submit" variant="outline">Apply</Button>
            {isController && <select className="h-8 rounded-lg border border-input bg-white px-2.5 text-xs" value={sort} onChange={(event) => setSort(event.target.value as typeof sort)}><option value="NEWEST">Newest submission</option><option value="OLDEST">Oldest submission</option><option value="HIGHEST_AMOUNT">Highest amount</option><option value="CLUB">Club name</option></select>}
            <Button type="button" variant="ghost" onClick={() => { setSearchText(''); setSearch(''); }}><RefreshCw /> Clear</Button>
          </form>

          {invoices.isLoading ? (
            <div className="space-y-2 p-5">{[1, 2, 3, 4].map((key) => <div key={key} className="h-12 animate-pulse rounded bg-slate-100" />)}</div>
          ) : invoices.isError ? (
            <div className="p-10 text-center text-sm text-red-700">Failed to load invoices. <button className="font-semibold underline" onClick={() => invoices.refetch()}>Retry</button></div>
          ) : (
            <InvoiceTable invoices={data} review={isController} />
          )}

          <div className="flex items-center justify-between border-t px-5 py-3 text-xs text-text-muted">
            <span>{metadata ? `${metadata.total} results` : `${data.length} results`}</span>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</Button>
              <span>Page {page}{metadata ? ` of ${Math.max(metadata.totalPages, 1)}` : ''}</span>
              <Button size="sm" variant="outline" disabled={!metadata || page >= metadata.totalPages} onClick={() => setPage((value) => value + 1)}>Next</Button>
            </div>
          </div>
        </CardContent>
      </Card>
      {showProcessed && (
        <Card className="gap-0 rounded-lg py-0">
          <CardHeader className="border-b px-5 py-4"><CardTitle>Recently Processed</CardTitle></CardHeader>
          <CardContent className="p-0">
            <InvoiceTable
              invoices={[
                ...(approvedProcessed.data?.data.invoices ?? []),
                ...(rejectedProcessed.data?.data.invoices ?? []),
              ].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()).slice(0, 5)}
            />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
