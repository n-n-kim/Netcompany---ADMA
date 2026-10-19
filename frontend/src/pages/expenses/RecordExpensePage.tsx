import { Field } from '@/components/common/Field';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  createExpense,
  removeExpenseDocument,
  submitExpense,
  updateExpense,
  uploadExpenseDocument,
  useExpense,
  useExpenseReferenceData,
  type ExpenseItemInput,
} from '@/features/expenses';
import { AllocationBadge } from '@/features/expenses/components';
import { useAuthStore } from '@/stores/useAuthStore';
import { formatVnd } from '@/utils/format';
import { Copy, FileText, Plus, Trash2, UploadCloud, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';

type DraftItem = Omit<ExpenseItemInput, 'actualQuantity'> & {
  key: string;
  actualQuantity: string;
};

const emptyItem = (): DraftItem => ({
  key: crypto.randomUUID(),
  budgetPlanItemId: null,
  description: '',
  category: '',
  actualQuantity: '1',
  unit: 'item',
  actualUnitPrice: 0,
});

function errorMessage(error: unknown) {
  const candidate = error as { response?: { data?: { message?: string } }; message?: string };
  return candidate.response?.data?.message ?? candidate.message ?? 'The request could not be completed.';
}

export default function RecordExpensePage() {
  const { invoiceId } = useParams();
  const editing = Boolean(invoiceId);
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const reference = useExpenseReferenceData();
  const detail = useExpense(invoiceId);
  const fileInput = useRef<HTMLInputElement>(null);
  const [budgetPlanId, setBudgetPlanId] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [invoiceDate, setInvoiceDate] = useState('');
  const [vendorName, setVendorName] = useState('');
  const [description, setDescription] = useState('');
  const [note, setNote] = useState('');
  const [items, setItems] = useState<DraftItem[]>([emptyItem()]);
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const plans = reference.data ?? [];
  const selectedPlan = plans.find((plan) => plan.id === budgetPlanId);
  const existingDocuments = detail.data?.documents ?? [];
  const totals = useMemo(() => {
    const amount = (item: DraftItem) => Number(item.actualQuantity || 0) * Number(item.actualUnitPrice || 0);
    return {
      total: items.reduce((sum, item) => sum + amount(item), 0),
      planned: items.filter((item) => item.budgetPlanItemId).reduce((sum, item) => sum + amount(item), 0),
      unplanned: items.filter((item) => !item.budgetPlanItemId).reduce((sum, item) => sum + amount(item), 0),
    };
  }, [items]);

  useEffect(() => {
    if (!editing && plans.length && !budgetPlanId) setBudgetPlanId(plans[0].id);
  }, [budgetPlanId, editing, plans]);

  useEffect(() => {
    const invoice = detail.data;
    if (!invoice) return;
    setBudgetPlanId(invoice.budgetPlanId);
    setInvoiceNumber(invoice.invoiceNumber);
    setInvoiceDate(invoice.invoiceDate);
    setVendorName(invoice.vendorName);
    setDescription(invoice.description ?? '');
    setNote(invoice.note ?? '');
    setItems(
      (invoice.items ?? []).map((item) => ({
        key: item.id,
        budgetPlanItemId: item.budgetPlanItemId,
        description: item.description,
        category: item.category,
        actualQuantity: String(item.actualQuantity),
        unit: item.unit,
        actualUnitPrice: Number(item.actualUnitPrice),
      })),
    );
  }, [detail.data]);

  const patchItem = (key: string, patch: Partial<DraftItem>) =>
    setItems((current) => current.map((item) => (item.key === key ? { ...item, ...patch } : item)));

  const chooseAllocation = (item: DraftItem, id: string) => {
    const approved = selectedPlan?.items.find((candidate) => candidate.id === id);
    patchItem(item.key, {
      budgetPlanItemId: id || null,
      category: approved?.category ?? item.category,
      unit: approved?.unit ?? item.unit,
      description: item.description || approved?.name || '',
    });
  };

  const validate = (forSubmit: boolean) => {
    const next: Record<string, string> = {};
    if (!budgetPlanId) next.budgetPlanId = 'An Approved Budget Plan is required.';
    if (!invoiceNumber.trim()) next.invoiceNumber = 'Invoice number is required.';
    if (!invoiceDate) next.invoiceDate = 'Invoice date is required.';
    if (!vendorName.trim()) next.vendorName = 'Vendor is required.';
    if (!items.length) next.items = 'At least one invoice item is required.';
    items.forEach((item, index) => {
      if (!item.description.trim()) next[`item-${index}`] = 'Description is required.';
      else if (Number(item.actualQuantity) <= 0) next[`item-${index}`] = 'Quantity must be greater than zero.';
      else if (Number(item.actualUnitPrice) < 0) next[`item-${index}`] = 'Unit price cannot be negative.';
    });
    if (forSubmit && existingDocuments.length + files.length === 0) {
      next.documents = 'At least one invoice document is required before submission.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const body = () => ({
    budgetPlanId,
    invoiceNumber: invoiceNumber.trim(),
    invoiceDate,
    vendorName: vendorName.trim(),
    description: description.trim() || null,
    note: note.trim() || null,
    items: items.map(({ key: _key, ...item }) => ({
      ...item,
      actualQuantity: Number(item.actualQuantity),
      actualUnitPrice: Number(item.actualUnitPrice),
    })),
  });

  const persist = async (shouldSubmit: boolean) => {
    if (!validate(shouldSubmit)) return;
    setBusy(true);
    try {
      let invoice = editing
        ? await updateExpense(invoiceId!, { ...body(), version: detail.data!.version })
        : await createExpense(body());
      for (const file of files) await uploadExpenseDocument(invoice.id, file);
      if (shouldSubmit) invoice = await submitExpense(invoice.id, invoice.version);
      toast.success(shouldSubmit ? 'Invoice submitted for review.' : 'Draft saved.');
      navigate(`/expenses/${invoice.id}`);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
      setConfirmSubmit(false);
    }
  };

  const deleteExistingDocument = async (documentId: string) => {
    if (!invoiceId || !window.confirm('Remove this invoice document?')) return;
    try {
      await removeExpenseDocument(invoiceId, documentId);
      await detail.refetch();
      toast.success('Document removed.');
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  if (reference.isLoading || (editing && detail.isLoading)) {
    return <div className="mx-auto max-w-6xl space-y-4">{[1, 2, 3].map((key) => <div key={key} className="h-40 animate-pulse rounded-lg bg-slate-200" />)}</div>;
  }
  if (reference.isError || (editing && detail.isError)) {
    return <div className="rounded-lg border border-red-200 bg-red-50 p-5 text-red-700">Failed to load the expense form.</div>;
  }
  if (!plans.length) {
    return (
      <div className="mx-auto max-w-3xl rounded-lg border bg-white p-10 text-center">
        <h1 className="text-xl font-semibold">No Approved Budget Plan available</h1>
        <p className="mt-2 text-sm text-text-muted">An expense invoice must use the latest Approved Budget Plan for the club.</p>
        <Button className="mt-5" variant="outline" render={<Link to="/expenses" />}>Return to Overview</Button>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-[1400px] flex-col gap-5 pb-24">
      <div>
        <p className="text-xs text-text-muted">Expense Tracking › {editing ? invoiceNumber : 'Record Expense'}</p>
        <h1 className="mt-1 text-2xl font-bold text-text-primary">{editing ? 'Edit Draft Invoice' : 'Record Expense Invoice'}</h1>
        <p className="mt-1 text-sm text-text-muted">Enter the invoice information and submit it to the Financial Controller.</p>
      </div>

      <Card className="rounded-lg">
        <CardHeader><CardTitle>Invoice Information</CardTitle></CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <Field label="Club"><Input value={selectedPlan?.clubName ?? user?.clubId ?? 'Assigned club'} disabled /></Field>
          <Field label="Budget Plan" required error={errors.budgetPlanId}>
            <select className="h-8 rounded-lg border border-input bg-white px-2.5 text-sm" value={budgetPlanId} onChange={(event) => { setBudgetPlanId(event.target.value); setItems([emptyItem()]); }} disabled={editing}>
              {plans.map((plan) => <option key={plan.id} value={plan.id}>{plan.title} · FY {plan.fiscalYear}</option>)}
            </select>
          </Field>
          <Field label="Submitted By"><Input value={user?.name ?? 'Current user'} disabled /></Field>
          <Field label="Invoice Number" required error={errors.invoiceNumber}><Input value={invoiceNumber} onChange={(event) => setInvoiceNumber(event.target.value)} placeholder="INV-BAD-2026-014" /></Field>
          <Field label="Invoice Date" required error={errors.invoiceDate}><Input type="date" value={invoiceDate} onChange={(event) => setInvoiceDate(event.target.value)} /></Field>
          <Field label="Vendor Name" required error={errors.vendorName}><Input value={vendorName} onChange={(event) => setVendorName(event.target.value)} placeholder="Vendor name" /></Field>
          <div className="md:col-span-2 xl:col-span-3">
            <Field label="Description"><textarea className="min-h-20 w-full rounded-lg border border-input bg-white p-2.5 text-sm" value={description} onChange={(event) => setDescription(event.target.value)} /></Field>
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-lg">
        <CardHeader><CardTitle>Invoice Documents</CardTitle></CardHeader>
        <CardContent>
          <input ref={fileInput} type="file" multiple accept="application/pdf,image/jpeg,image/png" className="hidden" onChange={(event) => setFiles((current) => [...current, ...Array.from(event.target.files ?? [])])} />
          <button type="button" onClick={() => fileInput.current?.click()} className="flex min-h-32 w-full flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 text-sm text-text-muted hover:border-pine-500 hover:bg-pine-50">
            <UploadCloud className="mb-2 size-7" />
            <span className="font-semibold text-text-primary">Upload invoice documents or receipts</span>
            <span className="mt-1 text-xs">PDF, JPG, PNG · maximum 10 MB per file</span>
          </button>
          {errors.documents && <p className="mt-2 text-xs text-red-600">{errors.documents}</p>}
          <div className="mt-3 grid gap-2 md:grid-cols-2">
            {existingDocuments.map((document) => (
              <div key={document.id} className="flex items-center gap-3 rounded-lg border p-3">
                <FileText className="size-5 text-pine-700" />
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{document.fileName}</p><p className="text-xs text-text-muted">{Math.ceil(Number(document.fileSize) / 1024)} KB</p></div>
                <Button size="icon-sm" variant="ghost" onClick={() => deleteExistingDocument(document.id)} aria-label="Remove document"><X /></Button>
              </div>
            ))}
            {files.map((file, index) => (
              <div key={`${file.name}-${index}`} className="flex items-center gap-3 rounded-lg border p-3">
                <FileText className="size-5 text-pine-700" />
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{file.name}</p><p className="text-xs text-text-muted">{Math.ceil(file.size / 1024)} KB · ready to upload</p></div>
                <Button size="icon-sm" variant="ghost" onClick={() => setFiles((current) => current.filter((_, i) => i !== index))} aria-label="Remove document"><X /></Button>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card className="gap-0 rounded-lg py-0">
        <CardHeader className="border-b px-5 py-4"><CardTitle>Invoice Items</CardTitle></CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="min-w-[1200px] w-full text-left text-sm">
              <thead><tr className="border-b bg-slate-50 text-[11px] uppercase text-text-muted">
                <th className="px-3 py-3">Item Description</th><th className="px-3 py-3">Category</th><th className="px-3 py-3">Quantity</th><th className="px-3 py-3">Unit</th><th className="px-3 py-3">Unit Price</th><th className="px-3 py-3">Actual Amount</th><th className="px-3 py-3">Budget Plan Item</th><th className="px-3 py-3">Allocation</th><th className="px-3 py-3">Action</th>
              </tr></thead>
              <tbody>{items.map((item, index) => (
                <tr key={item.key} className="border-b align-top">
                  <td className="min-w-52 p-2"><Input value={item.description} onChange={(event) => patchItem(item.key, { description: event.target.value })} />{errors[`item-${index}`] && <p className="mt-1 text-xs text-red-600">{errors[`item-${index}`]}</p>}</td>
                  <td className="min-w-40 p-2"><Input value={item.category} onChange={(event) => patchItem(item.key, { category: event.target.value })} /></td>
                  <td className="w-28 p-2"><Input type="number" inputMode="decimal" min="0.01" step="0.01" placeholder="Enter quantity" value={item.actualQuantity} onChange={(event) => patchItem(item.key, { actualQuantity: event.target.value })} /></td>
                  <td className="w-28 p-2"><Input value={item.unit} onChange={(event) => patchItem(item.key, { unit: event.target.value })} /></td>
                  <td className="w-40 p-2"><Input type="number" min="0" step="1000" value={item.actualUnitPrice} onChange={(event) => patchItem(item.key, { actualUnitPrice: Number(event.target.value) })} /></td>
                  <td className="whitespace-nowrap p-3 text-right font-mono font-semibold">{formatVnd(Number(item.actualQuantity || 0) * item.actualUnitPrice)} VND</td>
                  <td className="min-w-56 p-2"><select className="h-8 w-full rounded-lg border border-input bg-white px-2 text-sm" value={item.budgetPlanItemId ?? ''} onChange={(event) => chooseAllocation(item, event.target.value)}><option value="">No match — Unplanned</option>{selectedPlan?.items.map((planItem) => <option key={planItem.id} value={planItem.id}>{planItem.name} · {formatVnd(Number(planItem.approvedAmount))} VND</option>)}</select>{!item.budgetPlanItemId && <p className="mt-1 text-[11px] text-orange-700">This item will be reviewed as an unplanned expense.</p>}</td>
                  <td className="p-3"><AllocationBadge unplanned={!item.budgetPlanItemId} /></td>
                  <td className="p-2"><div className="flex gap-1"><Button size="icon-sm" variant="ghost" aria-label="Duplicate item" onClick={() => setItems((current) => [...current.slice(0, index + 1), { ...item, key: crypto.randomUUID() }, ...current.slice(index + 1)])}><Copy /></Button><Button size="icon-sm" variant="destructive" aria-label="Remove item" disabled={items.length === 1} onClick={() => window.confirm('Remove this invoice item?') && setItems((current) => current.filter((candidate) => candidate.key !== item.key))}><Trash2 /></Button></div></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          {errors.items && <p className="px-5 pt-3 text-xs text-red-600">{errors.items}</p>}
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
            <Button variant="outline" onClick={() => setItems((current) => [...current, emptyItem()])}><Plus /> Add Item</Button>
            <div className="grid grid-cols-4 gap-6 text-right text-xs text-text-muted">
              <div><p>Number of Items</p><p className="mt-1 font-semibold text-text-primary">{items.length}</p></div>
              <div><p>Planned Amount</p><p className="mt-1 font-semibold text-text-primary">{formatVnd(totals.planned)} VND</p></div>
              <div><p>Unplanned Amount</p><p className="mt-1 font-semibold text-orange-700">{formatVnd(totals.unplanned)} VND</p></div>
              <div><p>Invoice Total</p><p className="mt-1 font-mono text-base font-bold text-text-primary">{formatVnd(totals.total)} VND</p></div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-lg"><CardHeader><CardTitle>Internal Note</CardTitle></CardHeader><CardContent><Field label="Note to Financial Controller"><textarea className="min-h-24 w-full rounded-lg border border-input p-2.5 text-sm" value={note} onChange={(event) => setNote(event.target.value)} /></Field></CardContent></Card>

      <div className="sticky bottom-0 flex justify-end gap-2 border-t bg-white/95 px-5 py-3 shadow-lg backdrop-blur">
        <Button variant="ghost" render={<Link to="/expenses" />}>Cancel</Button>
        <Button variant="outline" disabled={busy} onClick={() => persist(false)}>{busy ? 'Saving…' : 'Save Draft'}</Button>
        <Button disabled={busy} onClick={() => validate(true) && setConfirmSubmit(true)}>Submit for Review</Button>
      </div>

      {confirmSubmit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4">
          <div className="w-full max-w-md rounded-lg bg-white p-5 shadow-xl">
            <h2 className="text-lg font-semibold">Submit invoice for review?</h2>
            <p className="mt-2 text-sm text-text-muted">Invoice <strong>{invoiceNumber}</strong> contains {items.length} items totalling <strong>{formatVnd(totals.total)} VND</strong>. Unplanned amount: <strong>{formatVnd(totals.unplanned)} VND</strong>.</p>
            <p className="mt-3 rounded-md bg-amber-50 p-3 text-xs text-amber-800">The invoice will be locked while it is under Financial Controller review.</p>
            <div className="mt-5 flex justify-end gap-2"><Button variant="ghost" onClick={() => setConfirmSubmit(false)}>Cancel</Button><Button disabled={busy} onClick={() => persist(true)}>{busy ? 'Submitting…' : 'Confirm Submission'}</Button></div>
          </div>
        </div>
      )}
    </div>
  );
}
