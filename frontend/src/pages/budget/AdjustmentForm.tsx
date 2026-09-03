import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { formatVND } from '../../data/mock';
import { PageHeader, Button, Select, Textarea, Card, Input, Alert } from '../../components/ui';

interface AdjItem { id: string; budgetItem: string; currentApproved: number; proposed: number; reason: string }

let seq = 1;
const uid = () => `ai_${Date.now()}_${seq++}`;

export default function AdjustmentForm() {
  const navigate = useNavigate();
  const { state, dispatch, toast } = useApp();
  const [planId, setPlanId] = useState('bp1');
  const [requestType, setRequestType] = useState('Increase');
  const [justification, setJustification] = useState('');
  const [items, setItems] = useState<AdjItem[]>([{ id: uid(), budgetItem: '', currentApproved: 0, proposed: 0, reason: '' }]);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const approvedPlans = state.budgetPlans.filter(p => p.status === 'Approved');

  const addItem = () => setItems(prev => [...prev, { id: uid(), budgetItem: '', currentApproved: 0, proposed: 0, reason: '' }]);
  const removeItem = (id: string) => setItems(prev => prev.filter(i => i.id !== id));
  const updateItem = (id: string, field: keyof AdjItem, value: string | number) =>
    setItems(prev => prev.map(i => i.id === id ? { ...i, [field]: value } : i));

  const validate = (submit: boolean) => {
    const e: Record<string, string> = {};
    if (submit && !justification.trim()) e.justification = 'Justification is required';
    if (items.length === 0) e.items = 'At least one adjustment item is required';
    items.forEach(i => {
      if (!i.budgetItem) e[`item_${i.id}`] = 'Budget item is required';
      if (i.proposed < 0) e[`proposed_${i.id}`] = 'Proposed amount must be zero or greater';
    });
    return e;
  };

  const save = (submit: boolean) => {
    const e = validate(submit);
    if (Object.keys(e).length) { setErrors(e); return; }
    const code = `ADJ-2026-${String(state.adjustments.length + 3).padStart(3, '0')}`;
    const plan = approvedPlans.find(p => p.id === planId);
    dispatch({
      type: 'ADD_ADJUSTMENT', req: {
        id: `ar${Date.now()}`, code, club: plan?.club ?? '', planId, planTitle: plan?.title ?? '',
        requestType, requestedBy: 'Sarah Lee',
        submittedAt: submit ? '18 Aug 2026, 12:00' : null,
        status: submit ? 'Submitted' : 'Draft',
        justification, items,
      },
    });
    toast(submit ? 'Adjustment request submitted' : 'Draft saved');
    navigate('/budget/adjustments');
  };

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Budget Planning' }, { label: 'Adjustments', href: '/budget/adjustments' }, { label: 'New Request' }]}
        title="New Adjustment Request"
        subtitle="Request changes to an approved budget plan"
      />
      <Card className="p-5 mb-5">
        <p className="text-sm font-semibold text-slate-800 mb-4">Request Details</p>
        <div className="grid grid-cols-2 gap-4">
          <Select
            label="Budget Plan"
            value={planId}
            onChange={e => setPlanId(e.target.value)}
            options={approvedPlans.map(p => ({ value: p.id, label: p.title }))}
          />
          <Select
            label="Request Type"
            value={requestType}
            onChange={e => setRequestType(e.target.value)}
            options={['Increase', 'Decrease', 'Reallocation'].map(t => ({ value: t, label: t }))}
          />
          <Textarea
            label="Justification"
            value={justification}
            onChange={e => setJustification(e.target.value)}
            error={errors.justification}
            placeholder="Explain why this adjustment is needed..."
            className="col-span-2"
          />
        </div>
      </Card>

      {errors.items && <div className="mb-4"><Alert type="error">{errors.items}</Alert></div>}

      <Card className="p-5 mb-5">
        <p className="text-sm font-semibold text-slate-800 mb-4">Adjustment Items</p>
        <div className="space-y-4">
          {items.map(item => (
            <div key={item.id} className="border border-gray-200 rounded p-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Budget Item"
                  value={item.budgetItem}
                  onChange={e => updateItem(item.id, 'budgetItem', e.target.value)}
                  placeholder="e.g. Tournament Shuttlecocks"
                  error={errors[`item_${item.id}`]}
                />
                <Input label="Reason" value={item.reason} onChange={e => updateItem(item.id, 'reason', e.target.value)} placeholder="Reason for this change" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-medium text-slate-600 uppercase tracking-wide">Current Approved Amount (VND)</label>
                  <input type="number" value={item.currentApproved} onChange={e => updateItem(item.id, 'currentApproved', Number(e.target.value))} className="h-10 px-3 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  <p className="text-xs text-slate-500">{formatVND(item.currentApproved)}</p>
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-medium text-slate-600 uppercase tracking-wide">Proposed Amount (VND)</label>
                  <input type="number" value={item.proposed} onChange={e => updateItem(item.id, 'proposed', Number(e.target.value))} className={`h-10 px-3 border rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${errors[`proposed_${item.id}`] ? 'border-red-400' : 'border-gray-300'}`} />
                  <p className={`text-xs font-medium ${item.proposed > item.currentApproved ? 'text-green-600' : item.proposed < item.currentApproved ? 'text-red-600' : 'text-slate-500'}`}>{formatVND(item.proposed)}</p>
                  {errors[`proposed_${item.id}`] && <p className="text-xs text-red-600">⚠ {errors[`proposed_${item.id}`]}</p>}
                </div>
              </div>
              {items.length > 1 && (
                <button onClick={() => removeItem(item.id)} className="text-xs text-red-600 hover:underline">Remove item</button>
              )}
            </div>
          ))}
        </div>
        <Button variant="secondary" size="sm" onClick={addItem} className="mt-3">+ Add Item</Button>
      </Card>

      <div className="flex gap-3">
        <Button variant="primary" onClick={() => save(true)}>Submit Request</Button>
        <Button variant="secondary" onClick={() => save(false)}>Save Draft</Button>
        <Button variant="secondary" onClick={() => navigate('/budget/adjustments')}>Cancel</Button>
      </div>
    </div>
  );
}
