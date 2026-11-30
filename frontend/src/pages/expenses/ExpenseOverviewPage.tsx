import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { AlertCircle, FilePlus2, Receipt, WalletCards } from 'lucide-react';
import { useRole } from '@/features/auth';
import { useExpenseDashboard } from '@/features/expenses';
import { useFiscalYears } from '@/features/fiscal-year';
import { Breadcrumbs, Button, Card, EmptyBlock, ErrorBlock, LoadingBlock, PaginationBar, Pill, ProgressBar, Vnd } from '@/components/common/kit';

const tone = (status: string) => status === 'APPROVED' ? 'green' : status === 'PENDING_REVIEW' ? 'amber' : status === 'REJECTED' ? 'red' : 'gray';

export default function ExpenseOverviewPage() {
  const { isClubMember, isFc } = useRole();
  const [planId, setPlanId] = useState('');
  const [view, setView] = useState<'events' | 'categories'>('events');
  const [page, setPage] = useState(1);
  // one fiscal year at a time (the operating one by default)
  const [fyId, setFyId] = useState('');
  const years = useFiscalYears();
  useEffect(() => setPage(1), [planId, fyId]);
  const dashboard = useExpenseDashboard(planId || undefined, page, fyId || undefined);
  if (dashboard.isLoading) return <LoadingBlock label="Loading expense data…" />;
  if (dashboard.isError || !dashboard.data) return <ErrorBlock message="Expense data could not be loaded." onRetry={() => dashboard.refetch()} />;
  const d = dashboard.data;
  const utilization = d.summary.approvedBudget ? (d.summary.actualSpending / d.summary.approvedBudget) * 100 : 0;

  return <div className="flex flex-col gap-4">
    <div className="flex items-start justify-between gap-4">
      <div><Breadcrumbs items={[{ label: 'Expense Tracking' }, { label: 'Overview' }]} /><h1 className="text-[24px] font-bold text-text-primary mt-1">Expense Tracking</h1></div>
      {isClubMember && <Link to="/expenses/new"><Button><FilePlus2 size={15}/> Record expense</Button></Link>}
    </div>

    <div className="flex items-center gap-3 rounded-lg border border-[#E2E8F0] bg-white px-4 py-3">
      <label className="text-[12px] font-semibold text-text-muted">Fiscal year</label>
      <select value={fyId || d.fiscalYearId || ''} onChange={(e) => { setFyId(e.target.value); setPlanId(''); }} className="rounded-md border border-[#CBD5E0] px-3 py-2 text-[13px]">
        {(years.data ?? []).map((y) => <option key={y.id} value={y.id}>FY{y.year}</option>)}
      </select>
      <label className="text-[12px] font-semibold text-text-muted">Budget plan</label>
      <select value={planId} onChange={(e) => setPlanId(e.target.value)} className="rounded-md border border-[#CBD5E0] px-3 py-2 text-[13px] min-w-64">
        <option value="">All plans of the year</option>{d.plans.map((p) => <option key={p.id} value={p.id}>{p.clubName} · {p.code}</option>)}
      </select>
      {isFc && <span className="ml-auto text-[12px] text-text-muted">Financial Controller view · all clubs</span>}
    </div>

    <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
      {[
        ['Approved budget', d.summary.approvedBudget, 'Approved planning baseline'],
        ['Actual spending', d.summary.actualSpending, `${Math.round(utilization)}% utilized`],
        ['Remaining', d.summary.remaining, 'Available approved budget'],
        ['Pending review', d.summary.pendingCount, 'invoice(s) waiting'],
      ].map(([label, value, hint], i) => <Card key={String(label)} className="p-4">
        <p className="text-[11px] uppercase tracking-wider font-semibold text-text-muted">{label}</p>
        <div className="mt-2 text-[21px] font-bold text-text-primary">{i === 3 ? value : <Vnd amount={Number(value)}/>}</div>
        <p className="mt-1 text-[11px] text-text-muted">{hint}</p>
      </Card>)}
    </div>

    {d.summary.unplannedSpending > 0 && <div className="flex items-center gap-2 rounded-md border border-[#FBD38D] bg-[#FFFAF0] px-4 py-3 text-[12px] text-[#9C4221]"><AlertCircle size={15}/> <b><Vnd amount={d.summary.unplannedSpending}/></b> approved spending is not linked to a planned item.</div>}

    <Card>
      <div className="flex items-center justify-between px-5 py-4 border-b border-[#EDF2F7]"><div><h2 className="text-[16px] font-bold">Spending breakdown</h2><p className="text-[12px] text-text-muted mt-0.5">Start with events; switch to categories only when needed.</p></div><div className="flex rounded-md border border-[#E2E8F0] p-1"><button onClick={() => setView('events')} className={`px-3 py-1.5 rounded text-[12px] font-semibold ${view === 'events' ? 'bg-[#103633] text-white' : ''}`}>By event</button><button onClick={() => setView('categories')} className={`px-3 py-1.5 rounded text-[12px] font-semibold ${view === 'categories' ? 'bg-[#103633] text-white' : ''}`}>By category</button></div></div>
      {view === 'events' ? (d.events.length ? <div className="overflow-x-auto"><table className="w-full text-[12px]"><thead className="bg-[#F7FAFC] text-text-muted uppercase"><tr>{['Club / event','Budget','Spent','Remaining','Items','Utilization'].map(x=><th key={x} className="text-left px-4 py-2.5">{x}</th>)}</tr></thead><tbody>{d.events.map((e) => { const p=e.budget ? e.spent/e.budget*100:0; return <tr key={e.eventId} className="border-t border-[#EDF2F7]"><td className="px-4 py-3"><b>{e.title}</b><div className="text-text-muted">{e.clubName}</div></td><td className="px-4"><Vnd amount={e.budget}/></td><td className="px-4"><Vnd amount={e.spent}/></td><td className={e.remaining < 0 ? 'px-4 text-[#C53030]' : 'px-4'}><Vnd amount={e.remaining}/></td><td className="px-4 font-mono">{e.itemsSpent}/{e.itemCount}</td><td className="px-4 min-w-36"><span className="font-mono">{Math.round(p)}%</span><ProgressBar value={p} tone={p>100?'amber':'green'} className="mt-1"/></td></tr>})}</tbody></table><PaginationBar pagination={d.eventsPagination} noun="events" onPageChange={setPage} /></div> : <EmptyBlock title="No approved event budget yet" />) : <div className="grid md:grid-cols-2 gap-3 p-4">{d.categories.map(c=>{const p=c.budget?c.spent/c.budget*100:0;return <div key={c.name} className="rounded-md border border-[#E2E8F0] p-3"><div className="flex justify-between"><b className="text-[13px]">{c.name}</b><span className="text-[12px]"><Vnd amount={c.spent}/> / <Vnd amount={c.budget}/></span></div><ProgressBar value={p} className="mt-2"/><p className="text-[11px] text-text-muted mt-1">{Math.round(p)}% used · <Vnd amount={c.remaining}/> remaining</p></div>})}</div>}
    </Card>

    <Card><div className="px-5 py-4 border-b border-[#EDF2F7]"><h2 className="text-[16px] font-bold flex items-center gap-2"><Receipt size={16}/> Recent invoices</h2></div>{d.recentInvoices.length ? <div>{d.recentInvoices.map(i=><Link to={`/expenses/${i.id}`} key={i.id} className="grid grid-cols-[1.2fr_1fr_1fr_auto] gap-3 px-5 py-3 border-t border-[#EDF2F7] hover:bg-[#F7FAFC] text-[12px]"><span><b>{i.invoiceNumber}</b><small className="block text-text-muted">{i.vendorName}</small></span><span>{i.invoiceDate}</span><Vnd amount={i.total}/><Pill tone={tone(i.status)}>{i.status.replace('_',' ')}</Pill></Link>)}</div> : <EmptyBlock title="No expenses recorded yet" hint="Create the first invoice from an approved or operating plan." action={isClubMember ? <Link to="/expenses/new"><Button size="sm"><WalletCards size={14}/> Record expense</Button></Link> : undefined}/>}</Card>
  </div>;
}

