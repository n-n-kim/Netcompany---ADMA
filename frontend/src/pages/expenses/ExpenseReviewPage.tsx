import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  approveExpense,
  expenseDocumentUrl,
  rejectExpense,
  saveExpenseReview,
  useExpense,
  useExpenseReferenceData,
  type ExpenseItemInput,
} from '@/features/expenses';
import { AllocationBadge, ExpenseStatusBadge } from '@/features/expenses/components';
import { formatDisplay, formatVnd } from '@/utils/format';
import { Download, FileText, RefreshCw, Save, ZoomIn, ZoomOut } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';

type ReviewItem = ExpenseItemInput & { key: string };

function errorMessage(error: unknown) {
  const candidate = error as { response?: { status?: number; data?: { message?: string } }; message?: string };
  return candidate.response?.data?.message ?? candidate.message ?? 'The request could not be completed.';
}

export default function ExpenseReviewPage() {
  const { invoiceId } = useParams();
  const navigate = useNavigate();
  const query = useExpense(invoiceId);
  const reference = useExpenseReferenceData();
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [invoiceDate, setInvoiceDate] = useState('');
  const [vendorName, setVendorName] = useState('');
  const [description, setDescription] = useState('');
  const [note, setNote] = useState('');
  const [items, setItems] = useState<ReviewItem[]>([]);
  const [version, setVersion] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [decision, setDecision] = useState<'APPROVE' | 'REJECT' | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [zoom, setZoom] = useState(100);
  const [documentIndex, setDocumentIndex] = useState(0);

  useEffect(() => {
    const invoice = query.data;
    if (!invoice) return;
    setInvoiceNumber(invoice.invoiceNumber);
    setInvoiceDate(invoice.invoiceDate);
    setVendorName(invoice.vendorName);
    setDescription(invoice.description ?? '');
    setNote(invoice.note ?? '');
    setVersion(invoice.version);
    setItems((invoice.items ?? []).map((item) => ({
      key: item.id,
      budgetPlanItemId: item.budgetPlanItemId,
      description: item.description,
      category: item.category,
      actualQuantity: Number(item.actualQuantity),
      unit: item.unit,
      actualUnitPrice: Number(item.actualUnitPrice),
    })));
    setDirty(false);
  }, [query.data]);

  const plan = reference.data?.find((candidate) => candidate.id === query.data?.budgetPlanId);
  const total = useMemo(() => items.reduce((sum, item) => sum + item.actualQuantity * item.actualUnitPrice, 0), [items]);
  const unplanned = useMemo(() => items.filter((item) => !item.budgetPlanItemId).reduce((sum, item) => sum + item.actualQuantity * item.actualUnitPrice, 0), [items]);
  const documents = query.data?.documents ?? [];
  const activeDocument = documents[documentIndex];
  const patchItem = (key: string, patch: Partial<ReviewItem>) => {
    setItems((current) => current.map((item) => item.key === key ? { ...item, ...patch } : item));
    setDirty(true);
  };

  const payload = () => ({
    version,
    invoiceNumber: invoiceNumber.trim(),
    invoiceDate,
    vendorName: vendorName.trim(),
    description: description.trim() || null,
    note: note.trim() || null,
    items: items.map(({ key: _key, ...item }) => item),
  });

  const save = async () => {
    setBusy(true);
    try {
      const invoice = await saveExpenseReview(invoiceId!, payload());
      setVersion(invoice.version);
      setDirty(false);
      toast.success('Review changes saved to Expense History.');
      await query.refetch();
    } catch (error) {
      toast.error(errorMessage(error));
      if ((error as { response?: { status?: number } }).response?.status === 409) await query.refetch();
    } finally { setBusy(false); }
  };

  const processDecision = async () => {
    if (dirty) {
      toast.error('Save review changes before making a decision.');
      return;
    }
    if (decision === 'REJECT' && rejectionReason.trim().length < 3) {
      toast.error('Rejection Reason is required.');
      return;
    }
    setBusy(true);
    try {
      const invoice = decision === 'APPROVE'
        ? await approveExpense(invoiceId!, version)
        : await rejectExpense(invoiceId!, version, rejectionReason.trim());
      toast.success(decision === 'APPROVE' ? 'Invoice approved and imported into Actual Spending.' : 'Invoice rejected.');
      navigate(`/expenses/${invoice.id}`);
    } catch (error) {
      toast.error(errorMessage(error));
      if ((error as { response?: { status?: number } }).response?.status === 409) await query.refetch();
      setDecision(null);
    } finally { setBusy(false); }
  };

  if (query.isLoading || reference.isLoading) return <div className="h-[70vh] animate-pulse rounded-lg bg-slate-200" />;
  if (query.isError || !query.data) return <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-red-700">Failed to load invoice. <button className="font-semibold underline" onClick={() => query.refetch()}>Refresh Invoice</button></div>;
  const data = query.data;
  if (data.status !== 'PENDING_REVIEW') {
    return <div className="mx-auto max-w-2xl rounded-lg border bg-white p-8 text-center"><ExpenseStatusBadge status={data.status} /><h1 className="mt-4 text-xl font-semibold">This invoice has already been processed.</h1><p className="mt-2 text-sm text-text-muted">Another Financial Controller may have completed the review.</p><Button className="mt-5" render={<Link to={`/expenses/${data.id}`} />}>View latest invoice</Button></div>;
  }

  return (
    <div className="mx-auto flex max-w-[1800px] flex-col gap-4 pb-24">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><p className="text-xs text-text-muted">Expense Control Center › Pending Review › {data.invoiceNumber}</p><div className="mt-1 flex items-center gap-3"><h1 className="text-2xl font-bold">Review Invoice {data.invoiceNumber}</h1><ExpenseStatusBadge status={data.status} /></div></div>
        <Button variant="outline" onClick={() => query.refetch()}><RefreshCw /> Refresh Invoice</Button>
      </div>

      <div className="grid gap-2 rounded-lg border bg-white p-4 text-sm sm:grid-cols-4 lg:grid-cols-8">
        {[['Club', data.clubName], ['Budget Plan', data.budgetPlanTitle], ['Vendor', data.vendorName], ['Invoice Date', data.invoiceDate], ['Submitted By', data.submittedByName], ['Submitted At', data.submittedAt ? formatDisplay(data.submittedAt) : '—'], ['Status', 'Pending Review'], ['Total Amount', `${formatVnd(total)} VND`]].map(([label, value]) => <div key={label}><p className="text-[10px] font-semibold uppercase text-text-muted">{label}</p><p className="mt-1 truncate font-medium">{value}</p></div>)}
      </div>

      {dirty && <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-medium text-amber-800">Unsaved Changes — save corrections before approving or rejecting.</div>}
      {unplanned > 0 && <div className="rounded-lg border border-orange-300 bg-orange-50 px-4 py-2 text-sm text-orange-800">This invoice contains {items.filter((item) => !item.budgetPlanItemId).length} Unplanned item(s), totalling {formatVnd(unplanned)} VND. The complete invoice may still be approved.</div>}

      <div className="grid min-h-[650px] gap-4 xl:grid-cols-[42%_58%]">
        <section className="flex min-h-[650px] flex-col overflow-hidden rounded-lg border bg-slate-900">
          <div className="flex items-center justify-between border-b border-white/10 px-3 py-2 text-white"><p className="text-sm font-semibold">Invoice Documents ({documents.length})</p><div className="flex gap-1"><Button size="icon-sm" variant="ghost" onClick={() => setZoom((value) => Math.max(50, value - 10))}><ZoomOut /></Button><span className="w-12 text-center text-xs leading-7">{zoom}%</span><Button size="icon-sm" variant="ghost" onClick={() => setZoom((value) => Math.min(200, value + 10))}><ZoomIn /></Button>{activeDocument && <Button size="icon-sm" variant="ghost" render={<a href={expenseDocumentUrl(data.id, activeDocument.id)} target="_blank" rel="noreferrer" />}><Download /></Button>}</div></div>
          <div className="flex flex-1 items-center justify-center overflow-auto bg-slate-800 p-4">
            {activeDocument ? activeDocument.contentType === 'application/pdf' ? <iframe title={activeDocument.fileName} src={expenseDocumentUrl(data.id, activeDocument.id)} className="h-full min-h-[560px] w-full bg-white" style={{ width: `${zoom}%` }} /> : <img src={expenseDocumentUrl(data.id, activeDocument.id)} alt={activeDocument.fileName} className="max-w-none" style={{ width: `${zoom}%` }} /> : <div className="text-center text-slate-300"><FileText className="mx-auto mb-2 size-10" />No invoice document</div>}
          </div>
          <div className="flex gap-2 overflow-x-auto border-t border-white/10 p-2">{documents.map((document, index) => <button key={document.id} onClick={() => setDocumentIndex(index)} className={`whitespace-nowrap rounded px-3 py-2 text-xs ${index === documentIndex ? 'bg-white text-slate-900' : 'bg-white/10 text-white'}`}>{document.fileName}</button>)}</div>
        </section>

        <section className="overflow-hidden rounded-lg border bg-white">
          <div className="border-b px-4 py-3"><h2 className="font-semibold">Structured Invoice Data</h2><p className="text-xs text-text-muted">Corrections are recorded with before and after values in Expense History.</p></div>
          <div className="grid gap-3 border-b p-4 sm:grid-cols-2">
            <label className="text-xs font-semibold text-text-muted">Invoice Number<Input className="mt-1" value={invoiceNumber} onChange={(event) => { setInvoiceNumber(event.target.value); setDirty(true); }} /></label>
            <label className="text-xs font-semibold text-text-muted">Invoice Date<Input className="mt-1" type="date" value={invoiceDate} onChange={(event) => { setInvoiceDate(event.target.value); setDirty(true); }} /></label>
            <label className="text-xs font-semibold text-text-muted">Vendor<Input className="mt-1" value={vendorName} onChange={(event) => { setVendorName(event.target.value); setDirty(true); }} /></label>
            <label className="text-xs font-semibold text-text-muted">Description<Input className="mt-1" value={description} onChange={(event) => { setDescription(event.target.value); setDirty(true); }} /></label>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-[1050px] w-full text-left text-xs"><thead><tr className="border-b bg-slate-50 uppercase text-text-muted"><th className="p-2">Item Description</th><th className="p-2">Category</th><th className="p-2">Quantity</th><th className="p-2">Unit</th><th className="p-2">Actual Unit Price</th><th className="p-2">Actual Spending</th><th className="p-2">Budget Plan Item</th><th className="p-2">Allocation</th></tr></thead>
              <tbody>{items.map((item) => {
                const approved = plan?.items.find((candidate) => candidate.id === item.budgetPlanItemId);
                return <tr key={item.key} className="border-b align-top"><td className="min-w-48 p-2"><Input value={item.description} onChange={(event) => patchItem(item.key, { description: event.target.value })} /></td><td className="min-w-32 p-2"><Input value={item.category} onChange={(event) => patchItem(item.key, { category: event.target.value })} /></td><td className="w-24 p-2"><Input type="number" min="0.01" step="0.01" value={item.actualQuantity} onChange={(event) => patchItem(item.key, { actualQuantity: Number(event.target.value) })} /></td><td className="w-24 p-2"><Input value={item.unit} onChange={(event) => patchItem(item.key, { unit: event.target.value })} /></td><td className="w-36 p-2"><Input type="number" min="0" value={item.actualUnitPrice} onChange={(event) => patchItem(item.key, { actualUnitPrice: Number(event.target.value) })} /></td><td className="whitespace-nowrap p-3 text-right font-mono font-semibold">{formatVnd(item.actualQuantity * item.actualUnitPrice)} VND</td><td className="min-w-52 p-2"><select className="h-8 w-full rounded-lg border bg-white px-2" value={item.budgetPlanItemId ?? ''} onChange={(event) => patchItem(item.key, { budgetPlanItemId: event.target.value || null })}><option value="">Unplanned</option>{plan?.items.map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.name}</option>)}</select>{approved && <div className="mt-2 rounded bg-blue-50 p-2 text-[10px] text-blue-800">Approved Quantity: {approved.approvedQuantity} · Approved Unit Price: {formatVnd(Number(approved.approvedUnitPrice))} VND · Approved Amount: {formatVnd(Number(approved.approvedAmount))} VND</div>}</td><td className="p-3"><AllocationBadge unplanned={!item.budgetPlanItemId} /></td></tr>;
              })}</tbody>
            </table>
          </div>
          <div className="p-4"><label className="text-xs font-semibold text-text-muted">Note to Financial Controller<textarea className="mt-1 min-h-20 w-full rounded-lg border p-2 text-sm" value={note} onChange={(event) => { setNote(event.target.value); setDirty(true); }} /></label></div>
        </section>
      </div>

      <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-3 border-t bg-white/95 px-5 py-3 shadow-lg backdrop-blur"><p className="text-xs text-text-muted">Approve & Import includes all items in official Actual Spending.</p><div className="flex gap-2"><Button variant="outline" disabled={!dirty || busy} onClick={save}><Save /> {busy ? 'Saving…' : 'Save Review Changes'}</Button><Button variant="destructive" disabled={busy || dirty} onClick={() => setDecision('REJECT')}>Reject Invoice</Button><Button disabled={busy || dirty} onClick={() => setDecision('APPROVE')}>Approve & Import</Button></div></div>

      {decision && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4"><div className="w-full max-w-md rounded-lg bg-white p-5 shadow-xl"><h2 className="text-lg font-semibold">{decision === 'APPROVE' ? 'Approve & Import invoice?' : 'Reject invoice?'}</h2><p className="mt-2 text-sm text-text-muted">{decision === 'APPROVE' ? `All ${items.length} items (${formatVnd(total)} VND) will become official Actual Spending. Unplanned items are included once and reported separately.` : 'The invoice will not be included in Actual Spending.'}</p>{decision === 'REJECT' && <label className="mt-4 block text-xs font-semibold text-text-muted">Rejection Reason<textarea autoFocus className="mt-1 min-h-24 w-full rounded-lg border p-2 text-sm" value={rejectionReason} onChange={(event) => setRejectionReason(event.target.value)} /></label>}<div className="mt-5 flex justify-end gap-2"><Button variant="ghost" onClick={() => setDecision(null)}>Cancel</Button><Button variant={decision === 'REJECT' ? 'destructive' : 'default'} disabled={busy} onClick={processDecision}>{busy ? 'Processing…' : decision === 'APPROVE' ? 'Confirm Approval' : 'Confirm Rejection'}</Button></div></div></div>}
    </div>
  );
}
