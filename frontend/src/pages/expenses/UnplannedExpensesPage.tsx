import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useUnplannedExpenses, type ExpenseStatus } from '@/features/expenses';
import { ExpenseStatusBadge } from '@/features/expenses/components';
import { formatVnd } from '@/utils/format';
import { useState } from 'react';
import { Link } from 'react-router';

export default function UnplannedExpensesPage() {
  const [status, setStatus] = useState<ExpenseStatus>('PENDING_REVIEW');
  const query = useUnplannedExpenses(status);
  const items = query.data ?? [];
  const total = items.reduce((sum, item) => sum + Number(item.actualAmount), 0);

  return (
    <div className="mx-auto flex max-w-[1400px] flex-col gap-5">
      <div><p className="text-xs text-text-muted">Expense Tracking › Unplanned Expenses</p><h1 className="mt-1 text-2xl font-bold">Unplanned Expenses</h1><p className="mt-1 text-sm text-text-muted">Monitor invoice items that are not linked to a Budget Plan Item.</p></div>
      <div className="rounded-lg border border-orange-200 bg-orange-50 px-4 py-3 text-sm text-orange-800">Approved unplanned items are included in Actual Spending.</div>
      <div className="grid gap-4 md:grid-cols-2"><Card className="rounded-lg"><CardHeader><CardTitle>{status === 'APPROVED' ? 'Approved Unplanned Spending' : 'Pending Unplanned Amount'}</CardTitle></CardHeader><CardContent><p className="text-financial-lg">{formatVnd(total)} VND</p></CardContent></Card><Card className="rounded-lg"><CardHeader><CardTitle>Number of Unplanned Items</CardTitle></CardHeader><CardContent><p className="text-financial-lg">{items.length}</p></CardContent></Card></div>
      <Card className="gap-0 rounded-lg py-0"><CardHeader className="border-b px-5 py-3"><div className="flex items-center justify-between"><CardTitle>Unplanned Invoice Items</CardTitle><div className="flex rounded-lg border p-0.5"><button className={`rounded-md px-3 py-1.5 text-xs font-semibold ${status === 'PENDING_REVIEW' ? 'bg-pine-800 text-white' : ''}`} onClick={() => setStatus('PENDING_REVIEW')}>Pending Review</button><button className={`rounded-md px-3 py-1.5 text-xs font-semibold ${status === 'APPROVED' ? 'bg-pine-800 text-white' : ''}`} onClick={() => setStatus('APPROVED')}>Approved</button></div></div></CardHeader><CardContent className="p-0">
        {query.isLoading ? <div className="p-10 text-center text-sm text-text-muted">Loading unplanned expenses…</div> : query.isError ? <div className="p-10 text-center text-sm text-red-700">Failed to load unplanned expenses.</div> : !items.length ? <div className="p-12 text-center text-sm text-text-muted">No unplanned expenses were found.</div> : <div className="overflow-x-auto"><table className="w-full min-w-[1000px] text-left text-sm"><thead><tr className="border-b bg-slate-50 text-[11px] uppercase text-text-muted"><th className="px-4 py-3">Invoice Number</th><th className="px-4 py-3">Club</th><th className="px-4 py-3">Date / Vendor</th><th className="px-4 py-3">Item Description</th><th className="px-4 py-3">Category</th><th className="px-4 py-3">Quantity</th><th className="px-4 py-3 text-right">Actual Amount</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Action</th></tr></thead><tbody>{items.map((item) => <tr key={item.id} className="border-b"><td className="px-4 py-3 font-semibold">{item.invoiceNumber}</td><td className="px-4 py-3">{item.clubName}</td><td className="px-4 py-3"><p>{item.invoiceDate}</p><p className="text-xs text-text-muted">{item.vendorName}</p></td><td className="px-4 py-3">{item.description}</td><td className="px-4 py-3">{item.category}</td><td className="px-4 py-3">{item.quantity} {item.unit}</td><td className="cell-financial px-4 py-3">{formatVnd(Number(item.actualAmount))} VND</td><td className="px-4 py-3"><ExpenseStatusBadge status={item.status as ExpenseStatus} /></td><td className="px-4 py-3"><Button size="sm" variant="outline" render={<Link to={status === 'PENDING_REVIEW' ? `/expenses/review/${item.invoiceId}` : `/expenses/${item.invoiceId}`} />}>View</Button></td></tr>)}</tbody></table></div>}
      </CardContent></Card>
    </div>
  );
}
