import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useApp } from '@/context/AppContext';
import { formatVND, BUDGET_CATEGORIES, type InvoiceItem } from '@/data/mock';
import {
  PageHeader, Card, Table, Tr, Td, Badge, Button,
  Input, Select, Textarea, Modal, Alert,
} from '@/components/ui';

const CATEGORIES = BUDGET_CATEGORIES.map(c => ({ value: c.name, label: c.name }));

interface EditedItem extends InvoiceItem {
  // same shape as InvoiceItem, fully editable copy
}

interface EditedHeader {
  vendor: string;
  invoiceDate: string;
  description: string;
}

export default function ExpenseReviewDetail() {
  const { invoiceId } = useParams<{ invoiceId: string }>();
  const { state, dispatch, toast, currentUser } = useApp();
  const navigate = useNavigate();

  const inv = state.invoices.find(i => i.id === invoiceId);

  const [editedItems, setEditedItems] = useState<EditedItem[]>(inv?.items ?? []);
  const [editedHeader, setEditedHeader] = useState<EditedHeader>({
    vendor: inv?.vendor ?? '',
    invoiceDate: inv?.invoiceDate ?? '',
    description: inv?.description ?? '',
  });
  const [hasChanges, setHasChanges] = useState(false);

  const [rejectModal, setRejectModal] = useState(false);
  const [approveModal, setApproveModal] = useState(false);
  const [rejectNote, setRejectNote] = useState('');
  const [internalNote, setInternalNote] = useState('');
  const [rejectError, setRejectError] = useState('');

  // When invoice changes (e.g. after a dispatch), re-sync if no unsaved edits
  useEffect(() => {
    if (inv && !hasChanges) {
      setEditedItems(inv.items.map(i => ({ ...i })));
      setEditedHeader({ vendor: inv.vendor, invoiceDate: inv.invoiceDate, description: inv.description ?? '' });
    }
  }, [inv?.id]);

  if (!inv) return <div className="p-8 text-slate-500">Invoice not found.</div>;

  const isPending = inv.status === 'Pending Review';

  // Budget plan items for the select
  const budgetPlan = state.budgetPlans.find(bp => bp.id === inv.budgetPlanId);
  const planItems = budgetPlan?.sections.flatMap(s => s.items) ?? [];
  const planItemOptions = [
    { value: '', label: 'Unplanned' },
    ...planItems.map(item => ({ value: item.id, label: item.name })),
  ];

  // Totals
  const plannedAmount = editedItems
    .filter(i => i.budgetPlanItem !== null)
    .reduce((s, i) => s + i.actualAmount, 0);
  const unplannedAmount = editedItems
    .filter(i => i.budgetPlanItem === null)
    .reduce((s, i) => s + i.actualAmount, 0);
  const invoiceTotal = plannedAmount + unplannedAmount;

  const anyUnplanned = editedItems.some(i => i.budgetPlanItem === null);

  function markChanged() {
    if (!hasChanges) setHasChanges(true);
  }

  function updateItem(idx: number, patch: Partial<EditedItem>) {
    setEditedItems(prev => prev.map((item, i) => {
      if (i !== idx) return item;
      const updated = { ...item, ...patch };
      // Recompute actualAmount
      if (patch.actualQty !== undefined || patch.actualUnitPrice !== undefined) {
        updated.actualAmount = updated.actualQty * updated.actualUnitPrice;
      }
      return updated;
    }));
    markChanged();
  }

  function updateBudgetPlanItem(idx: number, planItemId: string) {
    const planItem = planItems.find(p => p.id === planItemId);
    setEditedItems(prev => prev.map((item, i) => {
      if (i !== idx) return item;
      return {
        ...item,
        budgetPlanItemId: planItemId || null,
        budgetPlanItem: planItem?.name ?? null,
      };
    }));
    markChanged();
  }

  function removeItem(idx: number) {
    if (editedItems.length <= 1) return;
    setEditedItems(prev => prev.filter((_, i) => i !== idx));
    markChanged();
  }

  function addItem() {
    const newItem: EditedItem = {
      id: `new-${Date.now()}`,
      budgetPlanItem: null,
      budgetPlanItemId: null,
      description: '',
      category: 'Equipment',
      actualQty: 1,
      unit: 'Piece',
      actualUnitPrice: 0,
      actualAmount: 0,
    };
    setEditedItems(prev => [...prev, newItem]);
    markChanged();
  }

  function saveChanges() {
    if (!inv) return;
    const historyEntry = {
      id: `h-${Date.now()}`,
      timestamp: '18 Aug 2026, ' + new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
      actor: currentUser.name,
      actorRole: 'Financial Controller',
      action: 'Invoice Corrected',
      detail: 'Invoice items and/or header updated during review.',
    };
    dispatch({
      type: 'UPDATE_INVOICE',
      id: inv.id,
      patch: {
        vendor: editedHeader.vendor,
        invoiceDate: editedHeader.invoiceDate,
        description: editedHeader.description,
        items: editedItems,
        declaredTotal: invoiceTotal,
        history: [...inv.history, historyEntry],
      },
    });
    setHasChanges(false);
    toast('Review changes saved.');
  }

  function handleApprove() {
    if (!inv) return;
    dispatch({
      type: 'UPDATE_INVOICE_STATUS',
      id: inv.id,
      status: 'Approved',
      reviewedBy: currentUser.name,
      reviewedAt: '18 Aug 2026, 12:00',
    });
    toast('Invoice approved and included in Actual Spending.');
    setApproveModal(false);
    navigate(`/expenses/${inv.id}`);
  }

  function handleReject() {
    if (!inv) return;
    if (!rejectNote.trim()) {
      setRejectError('Rejection reason is required.');
      return;
    }
    dispatch({
      type: 'UPDATE_INVOICE_STATUS',
      id: inv.id,
      status: 'Rejected',
      reviewedBy: currentUser.name,
      reviewNote: rejectNote,
      reviewedAt: '18 Aug 2026, 12:00',
    });
    toast('Invoice rejected.');
    setRejectModal(false);
    navigate('/expenses/pending');
  }

  return (
    <div className="p-6 max-w-screen-xl mx-auto pb-32">
      <PageHeader
        breadcrumbs={[
          { label: 'Expense Control Center', href: '/expenses/control-center' },
          { label: 'Pending Review', href: '/expenses/pending' },
          { label: inv.number },
        ]}
        title={`Review Invoice ${inv.number}`}
      />

      {/* Top info strip */}
      <Card className="p-4 mb-5">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 text-sm">
          <div><p className="text-[11px] text-slate-400 uppercase font-semibold mb-0.5">Club</p><p className="font-medium text-slate-800">{inv.club}</p></div>
          <div><p className="text-[11px] text-slate-400 uppercase font-semibold mb-0.5">Budget Plan</p><p className="font-medium text-slate-800 text-xs">{inv.budgetPlan}</p></div>
          <div><p className="text-[11px] text-slate-400 uppercase font-semibold mb-0.5">Vendor</p><p className="font-medium text-slate-800">{inv.vendor}</p></div>
          <div><p className="text-[11px] text-slate-400 uppercase font-semibold mb-0.5">Invoice Date</p><p className="font-medium text-slate-800">{inv.invoiceDate}</p></div>
          <div><p className="text-[11px] text-slate-400 uppercase font-semibold mb-0.5">Submitted By</p><p className="font-medium text-slate-800">{inv.submittedBy}</p></div>
          <div><p className="text-[11px] text-slate-400 uppercase font-semibold mb-0.5">Status</p><Badge status={inv.status} /></div>
        </div>
      </Card>

      {!isPending && (
        <Alert type="info">
          <span className="font-medium">This invoice has already been processed</span> and is read-only. Status: <strong>{inv.status}</strong>
        </Alert>
      )}

      <div className="flex gap-5 mt-5">
        {/* LEFT — Document Viewer */}
        <div className="w-2/5 flex-shrink-0">
          <div className="sticky top-4">
            <Card className="overflow-hidden">
              <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
                <p className="text-sm font-semibold text-slate-800">Document Viewer</p>
                <span className="text-xs text-slate-400">Document 1 of 1</span>
              </div>
              <div className="bg-gray-100 flex items-center justify-center" style={{ minHeight: 320 }}>
                <div className="text-center p-8">
                  <svg className="mx-auto mb-3 text-slate-300" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round">
                    <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
                    <path d="M14 2v6h6M16 13H8M16 17H8M10 9H8" />
                  </svg>
                  <p className="text-sm font-medium text-slate-600">{inv.file || 'No file attached'}</p>
                  <p className="text-xs text-slate-400 mt-1">PDF Document</p>
                </div>
              </div>
              <div className="px-4 py-2 border-t border-gray-100 flex flex-wrap gap-1.5">
                <Button size="sm" variant="secondary">Prev</Button>
                <Button size="sm" variant="secondary">Next</Button>
                <Button size="sm" variant="secondary">Zoom In</Button>
                <Button size="sm" variant="secondary">Zoom Out</Button>
                <Button size="sm" variant="secondary">Rotate</Button>
                <Button size="sm" variant="secondary">Download</Button>
              </div>
              <div className="px-4 py-3 border-t border-gray-100">
                <p className="text-[11px] text-slate-400 uppercase font-semibold mb-1">Files</p>
                <p className="text-xs text-blue-600">{inv.file || '—'}</p>
              </div>
            </Card>
          </div>
        </div>

        {/* RIGHT — Invoice Data */}
        <div className="flex-1 min-w-0 space-y-4">
          {hasChanges && (
            <div className="bg-amber-50 border border-amber-200 rounded px-4 py-2.5 text-sm text-amber-800 font-medium">
              You have unsaved changes to this invoice.
            </div>
          )}

          {/* Editable header */}
          <Card className="p-4">
            <p className="text-sm font-semibold text-slate-800 mb-3">Invoice Details</p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-[11px] text-slate-400 uppercase font-semibold mb-1">Invoice Number</p>
                <p className="text-sm font-medium text-slate-800 font-mono">{inv.number}</p>
              </div>
              <Input
                label="Invoice Date"
                value={editedHeader.invoiceDate}
                onChange={e => { setEditedHeader(h => ({ ...h, invoiceDate: e.target.value })); markChanged(); }}
                disabled={!isPending}
              />
              <Input
                label="Vendor"
                value={editedHeader.vendor}
                onChange={e => { setEditedHeader(h => ({ ...h, vendor: e.target.value })); markChanged(); }}
                disabled={!isPending}
              />
              <Input
                label="Description"
                value={editedHeader.description}
                onChange={e => { setEditedHeader(h => ({ ...h, description: e.target.value })); markChanged(); }}
                disabled={!isPending}
              />
            </div>
          </Card>

          {/* Items table */}
          <Card className="overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-100">
              <p className="text-sm font-semibold text-slate-800">Invoice Items</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50">
                    {['#', 'Description', 'Category', 'Qty', 'Unit', 'Unit Price', 'Amount', 'Budget Plan Item', 'Allocation', 'Action'].map(h => (
                      <th key={h} className="text-left px-3 py-2.5 text-[11px] font-semibold text-slate-400 uppercase tracking-wide whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {editedItems.map((item, idx) => {
                    const linkedPlanItem = planItems.find(p => p.id === item.budgetPlanItemId);
                    const isUnplanned = item.budgetPlanItem === null;
                    return (
                      <>
                        <Tr key={item.id}>
                          <Td className="text-slate-400 text-xs">{idx + 1}</Td>
                          <Td>
                            <input
                              className="w-36 h-8 px-2 border rounded text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 border-gray-300"
                              value={item.description}
                              onChange={e => updateItem(idx, { description: e.target.value })}
                              disabled={!isPending}
                            />
                          </Td>
                          <Td>
                            <select
                              className="h-8 px-2 border rounded text-xs bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 border-gray-300"
                              value={item.category}
                              onChange={e => updateItem(idx, { category: e.target.value })}
                              disabled={!isPending}
                            >
                              {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                            </select>
                          </Td>
                          <Td>
                            <input
                              type="number"
                              className="w-16 h-8 px-2 border rounded text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 border-gray-300"
                              value={item.actualQty}
                              onChange={e => updateItem(idx, { actualQty: parseFloat(e.target.value) || 0 })}
                              disabled={!isPending}
                            />
                          </Td>
                          <Td>
                            <input
                              className="w-20 h-8 px-2 border rounded text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 border-gray-300"
                              value={item.unit}
                              onChange={e => updateItem(idx, { unit: e.target.value })}
                              disabled={!isPending}
                            />
                          </Td>
                          <Td>
                            <input
                              type="number"
                              className="w-28 h-8 px-2 border rounded text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 border-gray-300"
                              value={item.actualUnitPrice}
                              onChange={e => updateItem(idx, { actualUnitPrice: parseFloat(e.target.value) || 0 })}
                              disabled={!isPending}
                            />
                          </Td>
                          <Td className="font-medium text-xs whitespace-nowrap">{formatVND(item.actualAmount)}</Td>
                          <Td>
                            <select
                              className="h-8 px-2 border rounded text-xs bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 border-gray-300 max-w-[160px]"
                              value={item.budgetPlanItemId ?? ''}
                              onChange={e => updateBudgetPlanItem(idx, e.target.value)}
                              disabled={!isPending}
                            >
                              {planItemOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                            </select>
                          </Td>
                          <Td>
                            <Badge status={isUnplanned ? 'Unplanned' : 'Planned'} />
                          </Td>
                          <Td>
                            {isPending && editedItems.length > 1 && (
                              <button
                                className="text-xs text-red-500 hover:text-red-700 font-medium"
                                onClick={() => removeItem(idx)}
                              >
                                Remove
                              </button>
                            )}
                          </Td>
                        </Tr>
                        {/* Comparison row for planned items */}
                        {linkedPlanItem && (
                          <tr key={`compare-${item.id}`} className="bg-blue-50">
                            <td colSpan={2} />
                            <td colSpan={8} className="px-3 py-2">
                              <div className="grid grid-cols-2 gap-4 text-xs">
                                <div className="text-slate-500">
                                  <span className="font-semibold text-slate-700">Approved: </span>
                                  Qty {linkedPlanItem.approvedQty} | Unit Price {formatVND(linkedPlanItem.approvedUnitPrice)} | Amount {formatVND(linkedPlanItem.approvedAmount)}
                                </div>
                                <div className="text-slate-500">
                                  <span className="font-semibold text-slate-700">Actual: </span>
                                  Qty {item.actualQty} | Unit Price {formatVND(item.actualUnitPrice)} | Amount {formatVND(item.actualAmount)}
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                        {/* Unplanned warning */}
                        {isUnplanned && (
                          <tr key={`warn-${item.id}`}>
                            <td colSpan={10} className="px-3 pb-2 pt-0">
                              <div className="bg-orange-50 border border-orange-200 rounded px-3 py-2 text-xs text-orange-700">
                                No Budget Plan Item is assigned. If this invoice is approved, this amount will be included in Actual Spending and reported separately as Unplanned Spending.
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

            {isPending && (
              <div className="px-4 py-3 border-t border-gray-100">
                <Button variant="ghost" size="sm" onClick={addItem}>+ Add Item</Button>
              </div>
            )}

            {/* Totals */}
            <div className="px-4 py-3 border-t border-gray-200 bg-gray-50">
              <div className="flex justify-end gap-8 text-sm">
                <div className="text-right">
                  <p className="text-xs text-slate-400 mb-0.5">Planned Amount</p>
                  <p className="font-medium text-slate-800">{formatVND(plannedAmount)}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-orange-500 mb-0.5">Unplanned Amount</p>
                  <p className="font-medium text-orange-700">{formatVND(unplannedAmount)}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-400 mb-0.5">Invoice Total</p>
                  <p className="font-semibold text-slate-900">{formatVND(invoiceTotal)}</p>
                </div>
              </div>
            </div>
          </Card>

          {/* Save button */}
          {isPending && (
            <div className="flex justify-end">
              <Button variant="secondary" disabled={!hasChanges} onClick={saveChanges}>
                Save Review Changes
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Sticky action bar */}
      <div className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-gray-200 px-6 py-3 flex items-center justify-between">
        <Button variant="secondary" onClick={() => navigate('/expenses/pending')}>
          Back to Queue
        </Button>
        <div className="flex gap-2">
          <Button variant="secondary" disabled={!hasChanges || !isPending} onClick={saveChanges}>
            Save Review Changes
          </Button>
          {isPending && (
            <>
              <Button variant="destructive" onClick={() => { setRejectNote(''); setInternalNote(''); setRejectError(''); setRejectModal(true); }}>
                Reject
              </Button>
              <Button variant="primary" onClick={() => setApproveModal(true)}>
                Approve &amp; Import
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Reject Modal */}
      <Modal
        open={rejectModal}
        onClose={() => setRejectModal(false)}
        title="Reject Invoice"
        size="md"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setRejectModal(false)}>Cancel</Button>
            <Button variant="destructive" onClick={handleReject}>Reject Invoice</Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Textarea
            label="Rejection Reason (required)"
            value={rejectNote}
            onChange={e => { setRejectNote(e.target.value); setRejectError(''); }}
            error={rejectError}
            placeholder="Explain the reason for rejection..."
          />
          <Textarea
            label="Internal Note (optional)"
            value={internalNote}
            onChange={e => setInternalNote(e.target.value)}
            placeholder="Optional internal note..."
          />
        </div>
      </Modal>

      {/* Approve Modal */}
      <Modal
        open={approveModal}
        onClose={() => setApproveModal(false)}
        title="Approve Invoice"
        size="md"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setApproveModal(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleApprove}>Approve &amp; Import</Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div><p className="text-xs text-slate-500 mb-0.5">Invoice</p><p className="font-mono font-medium text-xs">{inv.number}</p></div>
            <div><p className="text-xs text-slate-500 mb-0.5">Club</p><p className="font-medium">{inv.club}</p></div>
            <div><p className="text-xs text-slate-500 mb-0.5">Items</p><p className="font-medium">{editedItems.length}</p></div>
            <div><p className="text-xs text-slate-500 mb-0.5">Planned Amount</p><p className="font-medium">{formatVND(plannedAmount)}</p></div>
            <div><p className="text-xs text-slate-500 mb-0.5">Unplanned Amount</p><p className="font-medium text-orange-700">{formatVND(unplannedAmount)}</p></div>
            <div><p className="text-xs text-slate-500 mb-0.5">Total</p><p className="font-semibold">{formatVND(invoiceTotal)}</p></div>
          </div>
          {anyUnplanned && (
            <div className="bg-orange-50 border border-orange-200 rounded px-3 py-2.5 text-sm text-orange-700">
              This invoice contains unplanned spending. The amount will be included in total Actual Spending and reported separately.
            </div>
          )}
          <p className="text-sm text-slate-600">
            Approving this invoice will include all invoice items in official Actual Spending.
          </p>
        </div>
      </Modal>
    </div>
  );
}
