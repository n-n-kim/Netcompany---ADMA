import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { expenseDocumentUrl, useExpense } from '@/features/expenses';
import { AllocationBadge, ExpenseStatusBadge } from '@/features/expenses/components';
import { useAuthStore } from '@/stores/useAuthStore';
import { formatDisplay, formatVnd } from '@/utils/format';
import { Download, FileText, Pencil, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';

export default function ExpenseDetailPage() {
  const { invoiceId } = useParams();
  const invoice = useExpense(invoiceId);
  const role = useAuthStore((state) => state.user?.roleName);
  const [tab, setTab] = useState<'details' | 'documents' | 'history'>('details');

  if (invoice.isLoading) return <div className="mx-auto max-w-6xl space-y-4">{[1, 2, 3].map((key) => <div key={key} className="h-36 animate-pulse rounded-lg bg-slate-200" />)}</div>;
  if (invoice.isError || !invoice.data) return <div className="mx-auto max-w-4xl rounded-lg border border-red-200 bg-red-50 p-6 text-red-700">Failed to load invoice. <button className="font-semibold underline" onClick={() => invoice.refetch()}>Retry</button></div>;
  const data = invoice.data;
  const canEdit = data.status === 'DRAFT' && (role === 'CLUB_OWNER' || role === 'CONTRIBUTOR');
  const canReview = data.status === 'PENDING_REVIEW' && role === 'FINANCIAL_CONTROLLER';
  const banner = data.status === 'PENDING_REVIEW'
    ? ['bg-amber-50 border-amber-200 text-amber-800', 'This invoice is awaiting Financial Controller review and is not yet included in Actual Spending.']
    : data.status === 'APPROVED'
      ? ['bg-emerald-50 border-emerald-200 text-emerald-800', 'This invoice is included in Actual Spending.']
      : data.status === 'REJECTED'
        ? ['bg-red-50 border-red-200 text-red-800', `This invoice was rejected and is not included in Actual Spending. Rejection Reason: ${data.rejectionReason}`]
        : ['bg-slate-50 border-slate-200 text-slate-700', 'This invoice is a Draft and has not been submitted for review.'];

  return (
    <div className="mx-auto flex max-w-[1300px] flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs text-text-muted">Expense Tracking › Invoice Detail</p>
          <div className="mt-1 flex items-center gap-3"><h1 className="text-2xl font-bold">Invoice {data.invoiceNumber}</h1><ExpenseStatusBadge status={data.status} /></div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => invoice.refetch()}><RefreshCw /> Refresh Invoice</Button>
          {canEdit && <Button render={<Link to={`/expenses/${data.id}/edit`} />}><Pencil /> Edit Draft</Button>}
          {canReview && <Button render={<Link to={`/expenses/review/${data.id}`} />}>Review Invoice</Button>}
        </div>
      </div>

      <div className={`rounded-lg border px-4 py-3 text-sm ${banner[0]}`}>{banner[1]}</div>

      <Card className="rounded-lg">
        <CardContent className="grid gap-x-8 gap-y-4 pt-1 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ['Club', data.clubName], ['Budget Plan', data.budgetPlanTitle], ['Vendor', data.vendorName], ['Invoice Date', data.invoiceDate],
            ['Submitted By', data.submittedByName], ['Submitted At', data.submittedAt ? formatDisplay(data.submittedAt) : 'Not submitted'],
            ['Reviewed By', data.reviewedByName ?? '—'], ['Total Amount', `${formatVnd(Number(data.total))} VND`],
          ].map(([label, value]) => <div key={label}><p className="text-[11px] font-semibold uppercase tracking-wide text-text-muted">{label}</p><p className="mt-1 text-sm font-medium text-text-primary">{value ?? '—'}</p></div>)}
        </CardContent>
      </Card>

      <Card className="gap-0 rounded-lg py-0">
        <CardHeader className="border-b px-5 py-0">
          <div className="flex gap-5">
            {([['details', 'Invoice Details'], ['documents', 'Documents'], ['history', 'Expense History']] as const).map(([key, label]) => (
              <button key={key} onClick={() => setTab(key)} className={`border-b-2 py-4 text-sm font-semibold ${tab === key ? 'border-pine-800 text-pine-800' : 'border-transparent text-text-muted'}`}>{label}</button>
            ))}
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {tab === 'details' && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-sm"><thead><tr className="border-b bg-slate-50 text-[11px] uppercase text-text-muted"><th className="px-4 py-3">Item</th><th className="px-4 py-3">Category</th><th className="px-4 py-3">Quantity</th><th className="px-4 py-3">Unit Price</th><th className="px-4 py-3 text-right">Actual Spending</th><th className="px-4 py-3">Budget Plan Item</th><th className="px-4 py-3">Allocation</th></tr></thead>
                <tbody>{data.items?.map((item) => <tr key={item.id} className="border-b"><td className="px-4 py-3 font-medium">{item.description}</td><td className="px-4 py-3">{item.category}</td><td className="px-4 py-3">{item.actualQuantity} {item.unit}</td><td className="px-4 py-3 font-mono">{formatVnd(Number(item.actualUnitPrice))} VND</td><td className="cell-financial px-4 py-3">{formatVnd(Number(item.actualAmount))} VND</td><td className="px-4 py-3">{item.budgetPlanItem?.name ?? 'No matching Budget Plan Item'}</td><td className="px-4 py-3"><AllocationBadge unplanned={!item.budgetPlanItemId} /></td></tr>)}</tbody>
              </table>
              {data.note && <div className="m-5 rounded-lg bg-slate-50 p-4"><p className="text-xs font-semibold uppercase text-text-muted">Note to Financial Controller</p><p className="mt-1 text-sm">{data.note}</p></div>}
            </div>
          )}
          {tab === 'documents' && (
            <div className="grid gap-3 p-5 md:grid-cols-2 lg:grid-cols-3">
              {data.documents?.length ? data.documents.map((document) => (
                <a key={document.id} href={expenseDocumentUrl(data.id, document.id)} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-lg border p-4 no-underline hover:bg-slate-50"><FileText className="size-7 text-pine-700" /><div className="min-w-0 flex-1"><p className="truncate font-medium text-text-primary">{document.fileName}</p><p className="text-xs text-text-muted">{Math.ceil(Number(document.fileSize) / 1024)} KB</p></div><Download className="size-4 text-text-muted" /></a>
              )) : <p className="col-span-full py-8 text-center text-sm text-text-muted">No invoice documents.</p>}
            </div>
          )}
          {tab === 'history' && (
            <div className="p-6">
              {data.history?.length ? <ol className="relative ml-2 border-l border-slate-200">{data.history.map((entry) => (
                <li key={entry.id} className="relative ml-6 pb-7 last:pb-0"><span className="absolute -left-[29px] top-0.5 size-3 rounded-full border-2 border-white bg-pine-700" /><div className="flex flex-wrap items-center gap-2"><p className="font-semibold text-text-primary">{entry.eventType.replace(/_/g, ' ')}</p><span className="text-xs text-text-muted">{formatDisplay(entry.createdAt)}</span></div><p className="mt-1 text-sm text-text-secondary">{entry.actorName ?? 'System'} · {entry.actorRole.replace(/_/g, ' ')}</p>{entry.note && <p className="mt-1 rounded bg-red-50 p-2 text-sm text-red-700">{entry.note}</p>}{entry.eventType === 'REVIEW_CORRECTED' && <details className="mt-2 text-xs text-text-muted"><summary className="cursor-pointer font-semibold">View before and after values</summary><pre className="mt-2 overflow-auto rounded bg-slate-50 p-3">{JSON.stringify({ before: entry.beforeData, after: entry.afterData }, null, 2)}</pre></details>}</li>
              ))}</ol> : <p className="py-8 text-center text-sm text-text-muted">No history entries.</p>}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
