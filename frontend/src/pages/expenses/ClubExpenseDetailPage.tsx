import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useClubExpenseDetail, type ExpenseInvoice } from '@/features/expenses';
import { ExpenseStatusBadge } from '@/features/expenses/components';
import { formatDisplay, formatVnd } from '@/utils/format';
import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';

type Tab = 'BUDGET' | 'APPROVED' | 'PENDING' | 'UNPLANNED' | 'HISTORY';

export default function ClubExpenseDetailPage() {
  const { clubId } = useParams();
  const query = useClubExpenseDetail(clubId);
  const [tab, setTab] = useState<Tab>('BUDGET');
  const history = useMemo(
    () => (query.data?.invoices ?? []).flatMap((invoice) =>
      (invoice.history ?? []).map((entry) => ({ ...entry, invoiceId: invoice.id, invoiceNumber: invoice.invoiceNumber })),
    ).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [query.data],
  );
  if (query.isLoading) return <div className="mx-auto h-[70vh] max-w-7xl animate-pulse rounded-lg bg-slate-200" />;
  if (query.isError || !query.data) return <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-red-700">Failed to load club expense detail.</div>;
  const { summary, budgetItems, invoices } = query.data;
  const approved = invoices.filter((invoice) => invoice.status === 'APPROVED');
  const pending = invoices.filter((invoice) => invoice.status === 'PENDING_REVIEW');
  const unplanned = approved.flatMap((invoice) => (invoice.items ?? []).filter((item) => !item.budgetPlanItemId).map((item) => ({ invoice, item })));

  return (
    <div className="mx-auto flex max-w-[1500px] flex-col gap-5">
      <div className="flex items-start justify-between gap-3"><div><p className="text-xs text-text-muted">Expense Tracking › Club Spending › {summary.clubName}</p><h1 className="mt-1 text-2xl font-bold">{summary.clubName} Expense Detail</h1><p className="mt-1 text-sm text-text-muted">FY {query.data.fiscalYear ?? '—'} · {summary.budgetPlanTitle ?? 'No Approved Budget Plan'}</p></div><Button variant="outline" render={<Link to="/expenses" />}>Back to Overview</Button></div>
      <div className="grid gap-4 md:grid-cols-4"><MetricCard label="Approved Amount" value={summary.approvedAmount} /><MetricCard label="Actual Spending" value={summary.actualSpending} /><MetricCard label="Pending Review Amount" value={summary.pendingAmount} help="Excluded from Actual Spending" /><MetricCard label="Unplanned Spending" value={summary.unplannedSpending} help="Included in Actual Spending" /></div>
      <Card className="gap-0 rounded-lg py-0"><CardHeader className="overflow-x-auto border-b px-5 py-0"><div className="flex min-w-max gap-5">{([['BUDGET', 'Budget Item Spending'], ['APPROVED', 'Approved Invoices'], ['PENDING', 'Pending Invoices'], ['UNPLANNED', 'Unplanned Spending'], ['HISTORY', 'Expense History']] as Array<[Tab, string]>).map(([key, label]) => <button key={key} onClick={() => setTab(key)} className={`border-b-2 py-4 text-sm font-semibold ${tab === key ? 'border-pine-800 text-pine-800' : 'border-transparent text-text-muted'}`}>{label}</button>)}</div></CardHeader><CardContent className="p-0">
        {tab === 'BUDGET' && <TableEmpty empty={!budgetItems.length}><table className="w-full min-w-[1100px] text-left text-sm"><thead><tr className="header-row"><Th>Budget Plan Item</Th><Th>Category</Th><Th>Approved Quantity</Th><Th>Approved Unit Price</Th><Th>Approved Amount</Th><Th>Actual Quantity</Th><Th>Actual Unit Price</Th><Th>Actual Spending</Th><Th>Status</Th></tr></thead><tbody>{budgetItems.map((item) => <tr key={item.id} className="border-b"><Td strong>{item.name}</Td><Td>{item.category}</Td><Td>{item.approvedQuantity} {item.unit}</Td><Money value={item.approvedUnitPrice} /><Money value={item.approvedAmount} /><Td>{item.actualQuantity} {item.unit}</Td><Money value={item.actualUnitPrice} /><Money value={item.actualSpending} /><Td><span className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${item.exceedsApproved ? 'border-amber-300 bg-amber-50 text-amber-800' : 'border-emerald-200 bg-emerald-50 text-emerald-700'}`}>{item.exceedsApproved ? 'Actual exceeds approved' : 'Within approved amount'}</span></Td></tr>)}</tbody></table></TableEmpty>}
        {tab === 'APPROVED' && <InvoiceRows invoices={approved} />}
        {tab === 'PENDING' && <><div className="border-b bg-amber-50 px-5 py-3 text-sm text-amber-800">Pending amounts are provisional and excluded from Actual Spending.</div><InvoiceRows invoices={pending} /></>}
        {tab === 'UNPLANNED' && <><div className="border-b bg-orange-50 px-5 py-3 text-sm text-orange-800">Unplanned Spending is included in the club’s total Actual Spending.</div><TableEmpty empty={!unplanned.length}><table className="w-full min-w-[900px] text-left text-sm"><thead><tr className="header-row"><Th>Invoice Number</Th><Th>Date</Th><Th>Vendor</Th><Th>Item</Th><Th>Category</Th><Th>Actual Spending</Th><Th>Approved By</Th><Th>Action</Th></tr></thead><tbody>{unplanned.map(({ invoice, item }) => <tr key={item.id} className="border-b"><Td strong>{invoice.invoiceNumber}</Td><Td>{invoice.invoiceDate}</Td><Td>{invoice.vendorName}</Td><Td>{item.description}</Td><Td>{item.category}</Td><Money value={item.actualAmount} /><Td>{invoice.reviewedByName ?? '—'}</Td><Td><Button size="sm" variant="outline" render={<Link to={`/expenses/${invoice.id}`} />}>View</Button></Td></tr>)}</tbody></table></TableEmpty></>}
        {tab === 'HISTORY' && <div className="p-6">{history.length ? <ol className="relative ml-2 border-l">{history.map((entry) => <li key={`${entry.invoiceId}-${entry.id}`} className="relative ml-6 pb-6"><span className="absolute -left-[29px] top-1 size-3 rounded-full border-2 border-white bg-pine-700" /><div className="flex flex-wrap gap-2"><Link className="font-semibold text-pine-800" to={`/expenses/${entry.invoiceId}`}>{entry.invoiceNumber}</Link><span className="text-sm font-medium">{entry.eventType.replace(/_/g, ' ')}</span><span className="text-xs text-text-muted">{formatDisplay(entry.createdAt)}</span></div><p className="mt-1 text-xs text-text-muted">{entry.actorName} · {entry.actorRole.replace(/_/g, ' ')}</p></li>)}</ol> : <p className="py-10 text-center text-sm text-text-muted">No expense history is available.</p>}</div>}
      </CardContent></Card>
    </div>
  );
}

function MetricCard({ label, value, help }: { label: string; value: string; help?: string }) { return <Card className="rounded-lg"><CardHeader><CardTitle className="text-xs uppercase tracking-wide text-text-muted">{label}</CardTitle></CardHeader><CardContent><p className="text-financial-lg">{formatVnd(Number(value))} VND</p>{help && <p className="mt-1 text-xs text-text-muted">{help}</p>}</CardContent></Card>; }
function Th({ children }: { children: React.ReactNode }) { return <th className="px-4 py-3 font-semibold">{children}</th>; }
function Td({ children, strong }: { children: React.ReactNode; strong?: boolean }) { return <td className={`px-4 py-3 ${strong ? 'font-semibold' : ''}`}>{children}</td>; }
function Money({ value }: { value: string }) { return <td className="cell-financial px-4 py-3">{formatVnd(Number(value))} VND</td>; }
function TableEmpty({ empty, children }: { empty: boolean; children: React.ReactNode }) { return empty ? <div className="p-12 text-center text-sm text-text-muted">No expense data is available for this section.</div> : <div className="overflow-x-auto">{children}</div>; }
function InvoiceRows({ invoices }: { invoices: ExpenseInvoice[] }) {
  return <TableEmpty empty={!invoices.length}><table className="w-full min-w-[900px] text-left text-sm"><thead><tr className="header-row"><Th>Invoice Number</Th><Th>Invoice Date</Th><Th>Vendor</Th><Th>Items</Th><Th>Actual Spending</Th><Th>Submitted By</Th><Th>Status</Th><Th>Action</Th></tr></thead><tbody>{invoices.map((invoice) => <tr key={invoice.id} className="border-b"><Td strong>{invoice.invoiceNumber}</Td><Td>{invoice.invoiceDate}</Td><Td>{invoice.vendorName}</Td><Td>{invoice.itemCount}</Td><Money value={invoice.total} /><Td>{invoice.submittedByName ?? '—'}</Td><Td><ExpenseStatusBadge status={invoice.status} /></Td><Td><Button size="sm" variant="outline" render={<Link to={`/expenses/${invoice.id}`} />}>View</Button></Td></tr>)}</tbody></table></TableEmpty>;
}
