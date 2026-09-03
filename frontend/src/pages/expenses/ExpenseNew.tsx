import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { BUDGET_PLANS, formatVND, type Invoice, type InvoiceItem } from '../../data/mock';
import {
  PageHeader, Button, Input, Select, Textarea, Card, Badge, Modal,
} from '../../components/ui';

let seq = 1;
const uid = () => `ii_${Date.now()}_${seq++}`;

interface MockFile {
  id: string;
  name: string;
  size: string;
}

interface ItemRow extends InvoiceItem {
  // all fields from InvoiceItem plus budgetPlanItemId we manage locally
}

export default function ExpenseNew() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const editId = searchParams.get('edit');
  const { state, dispatch, toast, currentUser } = useApp();

  const userClub = currentUser.club ?? '';
  const approvedPlans = BUDGET_PLANS.filter(p => p.club === userClub && p.status === 'Approved');

  // When editing, load existing invoice
  const existingInv = editId ? state.invoices.find(i => i.id === editId) : null;

  const [form, setForm] = useState({
    budgetPlanId: existingInv?.budgetPlanId ?? (approvedPlans[0]?.id ?? ''),
    number: existingInv?.number ?? '',
    invoiceDate: existingInv?.invoiceDate ?? '',
    vendor: existingInv?.vendor ?? '',
    description: existingInv?.description ?? '',
    internalNote: existingInv?.internalNote ?? '',
  });

  const [files, setFiles] = useState<MockFile[]>(
    existingInv?.file ? [{ id: 'f0', name: existingInv.file, size: '245 KB' }] : []
  );

  const [items, setItems] = useState<ItemRow[]>(
    existingInv?.items.length
      ? existingInv.items.map(it => ({ ...it }))
      : [{ id: uid(), budgetPlanItem: null, budgetPlanItemId: null, description: '', category: 'Equipment', actualQty: 1, unit: '', actualUnitPrice: 0, actualAmount: 0 }]
  );

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showConfirm, setShowConfirm] = useState(false);

  const selectedPlan = BUDGET_PLANS.find(p => p.id === form.budgetPlanId);
  const planItems = selectedPlan
    ? selectedPlan.sections.flatMap(s => s.items)
    : [];

  const updateField = <K extends keyof typeof form>(key: K, value: string) =>
    setForm(f => ({ ...f, [key]: value }));

  const updateItem = (id: string, field: keyof ItemRow, value: string | number | null) => {
    setItems(prev => prev.map(it => {
      if (it.id !== id) return it;
      const updated = { ...it, [field]: value } as ItemRow;
      if (field === 'actualQty' || field === 'actualUnitPrice') {
        updated.actualAmount =
          (field === 'actualQty' ? Number(value) : it.actualQty) *
          (field === 'actualUnitPrice' ? Number(value) : it.actualUnitPrice);
      }
      if (field === 'budgetPlanItemId') {
        const planItem = planItems.find(pi => pi.id === value);
        updated.budgetPlanItem = planItem ? planItem.name : null;
        updated.budgetPlanItemId = (value as string) || null;
        if (planItem) {
          updated.category = planItem.category;
          updated.unit = planItem.unit;
        }
      }
      return updated;
    }));
  };

  const addItem = () =>
    setItems(prev => [...prev, {
      id: uid(),
      budgetPlanItem: null,
      budgetPlanItemId: null,
      description: '',
      category: 'Equipment',
      actualQty: 1,
      unit: '',
      actualUnitPrice: 0,
      actualAmount: 0,
    }]);

  const removeItem = (id: string) => setItems(prev => prev.filter(i => i.id !== id));

  const addMockFile = () => {
    const names = ['invoice-document.pdf', 'receipt-scan.pdf', 'vendor-invoice.pdf'];
    setFiles(prev => [...prev, {
      id: `f_${Date.now()}`,
      name: names[prev.length % names.length],
      size: `${Math.floor(Math.random() * 400 + 100)} KB`,
    }]);
  };

  const removeFile = (id: string) => setFiles(prev => prev.filter(f => f.id !== id));

  const itemTotal = items.reduce((s, i) => s + i.actualAmount, 0);
  const plannedTotal = items.filter(i => i.budgetPlanItem !== null).reduce((s, i) => s + i.actualAmount, 0);
  const unplannedTotal = items.filter(i => i.budgetPlanItem === null).reduce((s, i) => s + i.actualAmount, 0);

  const validate = () => {
    const e: Record<string, string> = {};
    if (!form.number.trim()) e.number = 'Invoice number is required';
    if (!form.invoiceDate) e.invoiceDate = 'Invoice date is required';
    if (!form.vendor.trim()) e.vendor = 'Vendor name is required';
    if (files.length === 0) e.files = 'At least one document is required';
    if (items.length === 0) e.items = 'At least one item is required';
    items.forEach((it, idx) => {
      if (!it.description.trim()) e[`item_desc_${idx}`] = 'Description required';
      if (it.actualQty <= 0) e[`item_qty_${idx}`] = 'Qty must be > 0';
    });
    return e;
  };

  const buildInvoice = (status: Invoice['status']): Invoice => ({
    id: existingInv?.id ?? `inv-new-${Date.now()}`,
    number: form.number,
    club: userClub,
    clubId: selectedPlan?.id ?? '',
    vendor: form.vendor,
    invoiceDate: form.invoiceDate,
    submittedBy: currentUser.name,
    submittedAt: new Date().toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
    declaredTotal: itemTotal,
    currency: 'VND',
    status,
    budgetPlan: selectedPlan?.title ?? '',
    budgetPlanId: form.budgetPlanId,
    description: form.description,
    internalNote: form.internalNote,
    file: files[0]?.name ?? '',
    items,
    history: [
      {
        id: `h_${Date.now()}`,
        timestamp: new Date().toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
        actor: currentUser.name,
        actorRole: state.role === 'club_owner' ? 'Club Owner' : 'Contributor',
        action: status === 'Draft' ? 'Draft Created' : 'Submitted for Review',
        detail: status === 'Draft' ? 'Invoice draft created.' : 'Invoice submitted for Financial Controller review.',
      },
    ],
  });

  const saveDraft = () => {
    const e = validate();
    // For draft, only require number
    const draftErrors: Record<string, string> = {};
    if (!form.number.trim()) draftErrors.number = 'Invoice number is required';
    if (Object.keys(draftErrors).length) { setErrors(draftErrors); return; }
    const inv = buildInvoice('Draft');
    if (existingInv) {
      dispatch({ type: 'UPDATE_INVOICE', id: existingInv.id, patch: inv });
    } else {
      dispatch({ type: 'ADD_INVOICE', invoice: inv });
    }
    toast('Draft saved');
    navigate('/expenses');
  };

  const submitForReview = () => {
    const e = validate();
    if (Object.keys(e).length) { setErrors(e); return; }
    setErrors({});
    setShowConfirm(true);
  };

  const confirmSubmit = () => {
    const inv = buildInvoice('Pending Review');
    if (existingInv) {
      dispatch({ type: 'UPDATE_INVOICE', id: existingInv.id, patch: inv });
    } else {
      dispatch({ type: 'ADD_INVOICE', invoice: inv });
    }
    toast('Invoice submitted for review');
    navigate('/expenses');
  };

  const CATEGORIES = ['Equipment', 'Operational', 'Event', 'Recurring Activity', 'Sponsorship'];

  return (
    <div className="pb-24">
      <PageHeader
        breadcrumbs={[{ label: 'Expense Tracking', href: '/expenses' }, { label: 'Record Expense' }]}
        title="Record Expense Invoice"
        subtitle="Submit an expense invoice for Financial Controller review"
      />

      <div className="space-y-5">
        {/* SECTION A — Invoice Information */}
        <Card className="p-5">
          <p className="text-sm font-semibold text-slate-800 mb-1">A. Invoice Information</p>
          <p className="text-xs text-slate-500 mb-4">Basic details of the expense invoice</p>
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1">
              <label className="text-xs font-medium text-slate-600 uppercase tracking-wide">Club</label>
              <div className="h-10 px-3 bg-gray-50 border border-gray-200 rounded flex items-center text-sm text-slate-700">
                {userClub}
              </div>
            </div>
            <Select
              label="Budget Plan"
              value={form.budgetPlanId}
              onChange={e => updateField('budgetPlanId', e.target.value)}
              options={approvedPlans.map(p => ({ value: p.id, label: `${p.title} (${p.cycle})` }))}
              placeholder={approvedPlans.length === 0 ? 'No approved plans' : undefined}
            />
            <Input
              label="Invoice Number"
              value={form.number}
              onChange={e => updateField('number', e.target.value)}
              error={errors.number}
              placeholder="e.g. INV-BAD-2026-025"
              required
            />
            <Input
              label="Invoice Date"
              type="date"
              value={form.invoiceDate}
              onChange={e => updateField('invoiceDate', e.target.value)}
              error={errors.invoiceDate}
              required
            />
            <Input
              label="Vendor Name"
              value={form.vendor}
              onChange={e => updateField('vendor', e.target.value)}
              error={errors.vendor}
              placeholder="Vendor or supplier name"
              required
            />
            <div className="flex flex-col gap-1">
              <label className="text-xs font-medium text-slate-600 uppercase tracking-wide">Submitted By</label>
              <div className="h-10 px-3 bg-gray-50 border border-gray-200 rounded flex items-center text-sm text-slate-700">
                {currentUser.name}
              </div>
            </div>
            <div className="col-span-2">
              <Textarea
                label="Description (optional)"
                value={form.description}
                onChange={e => updateField('description', e.target.value)}
                placeholder="Brief description of the expense"
              />
            </div>
          </div>
        </Card>

        {/* SECTION B — Invoice Documents */}
        <Card className="p-5">
          <p className="text-sm font-semibold text-slate-800 mb-1">B. Invoice Documents</p>
          <p className="text-xs text-slate-500 mb-4">Upload at least one invoice document (PDF)</p>
          {errors.files && (
            <p className="text-xs text-red-600 mb-3 flex items-center gap-1">
              <span>!</span> {errors.files}
            </p>
          )}

          {/* Upload area */}
          <button
            type="button"
            onClick={addMockFile}
            className="w-full border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-blue-400 hover:bg-blue-50 transition-colors group mb-4"
          >
            <div className="flex flex-col items-center gap-2">
              <svg width="32" height="32" viewBox="0 0 32 32" fill="none" className="text-slate-400 group-hover:text-blue-500 transition-colors">
                <path d="M16 4v16M8 12l8-8 8 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M6 24h20" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              <div>
                <p className="text-sm font-medium text-slate-600 group-hover:text-blue-600">Click to add document</p>
                <p className="text-xs text-slate-400 mt-0.5">PDF, JPG, PNG — max 10 MB</p>
              </div>
            </div>
          </button>

          {/* File list */}
          {files.length > 0 && (
            <div className="space-y-2">
              {files.map(f => (
                <div key={f.id} className="flex items-center gap-3 p-3 border border-gray-200 rounded bg-gray-50">
                  {/* PDF icon */}
                  <svg width="28" height="32" viewBox="0 0 28 32" fill="none" className="flex-shrink-0">
                    <path d="M4 0h14l10 10v18a2 2 0 01-2 2H4a2 2 0 01-2-2V2a2 2 0 012-2z" fill="#fee2e2" stroke="#fca5a5" strokeWidth="1" />
                    <path d="M18 0l10 10H20a2 2 0 01-2-2V0z" fill="#fca5a5" />
                    <text x="5" y="26" fontSize="7" fill="#dc2626" fontFamily="monospace" fontWeight="bold">PDF</text>
                  </svg>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-700 truncate">{f.name}</p>
                    <p className="text-xs text-slate-400">PDF · {f.size}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeFile(f.id)}
                    className="flex-shrink-0 text-slate-400 hover:text-red-500 transition-colors p-1"
                    aria-label="Remove file"
                  >
                    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                      <path d="M1 1l12 12M13 1L1 13" />
                    </svg>
                  </button>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* SECTION C — Invoice Items */}
        <Card className="p-5">
          <p className="text-sm font-semibold text-slate-800 mb-1">C. Invoice Items</p>
          <p className="text-xs text-slate-500 mb-4">List all expense line items. Link each to a budget plan item where applicable.</p>
          {errors.items && (
            <p className="text-xs text-red-600 mb-3">At least one item is required</p>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50">
                  {['Description', 'Category', 'Qty', 'Unit', 'Unit Price (VND)', 'Amount (VND)', 'Budget Plan Item', 'Allocation', ''].map(h => (
                    <th key={h} className="px-3 py-2 text-left text-[11px] font-semibold text-slate-400 uppercase tracking-wide whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {items.map((item, idx) => {
                  const planItem = planItems.find(pi => pi.id === item.budgetPlanItemId);
                  const isUnplanned = item.budgetPlanItem === null;
                  return (
                    <>
                      <tr key={item.id} className="border-b border-gray-100 hover:bg-slate-50">
                        <td className="px-3 py-2 min-w-[160px]">
                          <input
                            type="text"
                            value={item.description}
                            onChange={e => updateItem(item.id, 'description', e.target.value)}
                            placeholder="Item description"
                            className={`w-full h-8 px-2 border rounded text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 ${errors[`item_desc_${idx}`] ? 'border-red-400' : 'border-gray-300'}`}
                          />
                        </td>
                        <td className="px-3 py-2 min-w-[130px]">
                          <select
                            value={item.category}
                            onChange={e => updateItem(item.id, 'category', e.target.value)}
                            className="w-full h-8 px-2 border border-gray-300 rounded text-sm bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                          >
                            {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                          </select>
                        </td>
                        <td className="px-3 py-2 w-16">
                          <input
                            type="number"
                            min="0"
                            value={item.actualQty}
                            onChange={e => updateItem(item.id, 'actualQty', Number(e.target.value))}
                            className={`w-full h-8 px-2 border rounded text-sm text-right focus:outline-none focus:ring-1 focus:ring-blue-500 ${errors[`item_qty_${idx}`] ? 'border-red-400' : 'border-gray-300'}`}
                          />
                        </td>
                        <td className="px-3 py-2 w-20">
                          <input
                            type="text"
                            value={item.unit}
                            onChange={e => updateItem(item.id, 'unit', e.target.value)}
                            placeholder="Piece"
                            className="w-full h-8 px-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                          />
                        </td>
                        <td className="px-3 py-2 w-28">
                          <input
                            type="number"
                            min="0"
                            value={item.actualUnitPrice}
                            onChange={e => updateItem(item.id, 'actualUnitPrice', Number(e.target.value))}
                            className="w-full h-8 px-2 border border-gray-300 rounded text-sm text-right focus:outline-none focus:ring-1 focus:ring-blue-500"
                          />
                        </td>
                        <td className="px-3 py-2 w-32">
                          <div className="h-8 px-2 bg-gray-50 border border-gray-200 rounded flex items-center text-sm font-medium text-right justify-end">
                            {item.actualAmount.toLocaleString()}
                          </div>
                        </td>
                        <td className="px-3 py-2 min-w-[200px]">
                          <select
                            value={item.budgetPlanItemId ?? ''}
                            onChange={e => updateItem(item.id, 'budgetPlanItemId', e.target.value || null)}
                            className="w-full h-8 px-2 border border-gray-300 rounded text-sm bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                          >
                            <option value="">Unplanned (no plan item)</option>
                            {planItems.map(pi => (
                              <option key={pi.id} value={pi.id}>{pi.name}</option>
                            ))}
                          </select>
                        </td>
                        <td className="px-3 py-2 w-24">
                          <Badge status={isUnplanned ? 'Unplanned' : 'Planned'} />
                        </td>
                        <td className="px-3 py-2 w-12">
                          {items.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeItem(item.id)}
                              className="text-slate-400 hover:text-red-500 transition-colors p-1"
                              aria-label="Remove item"
                            >
                              <svg width="13" height="13" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                                <path d="M1 1l12 12M13 1L1 13" />
                              </svg>
                            </button>
                          )}
                        </td>
                      </tr>
                      {isUnplanned && (
                        <tr key={`hint_${item.id}`} className="border-b border-gray-100 bg-orange-50">
                          <td colSpan={9} className="px-3 py-1.5">
                            <p className="text-xs text-orange-600">
                              This item will be reviewed as an unplanned expense.
                            </p>
                          </td>
                        </tr>
                      )}
                      {!isUnplanned && planItem && (
                        <tr key={`plan_${item.id}`} className="border-b border-gray-100 bg-blue-50">
                          <td colSpan={9} className="px-3 py-1.5">
                            <div className="flex items-center gap-4 text-xs text-blue-700">
                              <span>Approved Qty: <strong>{planItem.approvedQty}</strong></span>
                              <span>Approved Unit Price: <strong>{planItem.approvedUnitPrice.toLocaleString()} VND</strong></span>
                              <span>Approved Amount: <strong>{planItem.approvedAmount.toLocaleString()} VND</strong></span>
                            </div>
                          </td>
                        </tr>
                      )}
                    </>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="mt-3">
            <Button variant="secondary" size="sm" onClick={addItem}>+ Add Item</Button>
          </div>

          {/* Summary */}
          <div className="mt-4 pt-4 border-t border-gray-100">
            <div className="grid grid-cols-4 gap-4">
              <div className="bg-gray-50 rounded p-3">
                <p className="text-xs text-slate-500 mb-0.5">Number of Items</p>
                <p className="text-base font-semibold text-slate-800">{items.length}</p>
              </div>
              <div className="bg-blue-50 rounded p-3">
                <p className="text-xs text-blue-500 mb-0.5">Planned Amount</p>
                <p className="text-base font-semibold text-blue-800">{formatVND(plannedTotal)}</p>
              </div>
              <div className="bg-orange-50 rounded p-3">
                <p className="text-xs text-orange-500 mb-0.5">Unplanned Amount</p>
                <p className="text-base font-semibold text-orange-800">{formatVND(unplannedTotal)}</p>
              </div>
              <div className="bg-slate-800 rounded p-3">
                <p className="text-xs text-slate-300 mb-0.5">Invoice Total</p>
                <p className="text-base font-semibold text-white">{formatVND(itemTotal)}</p>
              </div>
            </div>
          </div>
        </Card>

        {/* SECTION D — Internal Note */}
        <Card className="p-5">
          <p className="text-sm font-semibold text-slate-800 mb-1">D. Internal Note</p>
          <p className="text-xs text-slate-500 mb-4">Optional note to the Financial Controller</p>
          <Textarea
            label="Note to Financial Controller"
            value={form.internalNote}
            onChange={e => updateField('internalNote', e.target.value)}
            placeholder="Add any context or notes for the Financial Controller..."
          />
        </Card>
      </div>

      {/* Sticky bottom bar */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 px-6 py-3 flex items-center justify-between z-10">
        <Button variant="secondary" onClick={() => navigate('/expenses')}>Cancel</Button>
        <div className="flex items-center gap-3">
          {Object.keys(errors).length > 0 && (
            <p className="text-xs text-red-600">Please fix errors before submitting</p>
          )}
          <Button variant="secondary" onClick={saveDraft}>Save Draft</Button>
          <Button variant="primary" onClick={submitForReview}>Submit for Review</Button>
        </div>
      </div>

      {/* Submission confirmation modal */}
      <Modal
        open={showConfirm}
        onClose={() => setShowConfirm(false)}
        title="Confirm Invoice Submission"
        footer={
          <div className="flex gap-3 justify-end">
            <Button variant="secondary" onClick={() => setShowConfirm(false)}>Cancel</Button>
            <Button variant="primary" onClick={confirmSubmit}>Confirm Submission</Button>
          </div>
        }
      >
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <p className="text-xs text-slate-500 uppercase mb-0.5">Invoice Number</p>
              <p className="font-medium">{form.number || '—'}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500 uppercase mb-0.5">Number of Items</p>
              <p className="font-medium">{items.length}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500 uppercase mb-0.5">Invoice Total</p>
              <p className="font-semibold text-slate-900">{formatVND(itemTotal)}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500 uppercase mb-0.5">Unplanned Amount</p>
              <p className={`font-medium ${unplannedTotal > 0 ? 'text-orange-600' : 'text-slate-700'}`}>
                {formatVND(unplannedTotal)}
              </p>
            </div>
          </div>
          <div className="bg-amber-50 border border-amber-200 rounded p-3 text-xs text-amber-700">
            This invoice will be locked while under review and will not be included in Actual Spending until approved by the Financial Controller.
          </div>
        </div>
      </Modal>
    </div>
  );
}
