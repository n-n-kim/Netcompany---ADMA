import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { BUDGET_CATEGORIES, CLUBS, formatVND, type BudgetItem, type BudgetPlan, type PlanSection } from '../../data/mock';
import { PageHeader, Button, Input, Select, Textarea, Card, Alert, ConfirmDialog } from '../../components/ui';

let idSeq = 1;
const uid = () => `new_${Date.now()}_${idSeq++}`;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function ItemRow({ item, onChange, onRemove }: { item: BudgetItem; onChange: (b: BudgetItem) => void; onRemove: () => void }) {
  const amt = item.approvedQty * item.approvedUnitPrice;
  const update = (field: keyof BudgetItem, value: unknown) => onChange({ ...item, [field]: value, approvedAmount: field === 'approvedQty' ? Number(value) * item.approvedUnitPrice : field === 'approvedUnitPrice' ? item.approvedQty * Number(value) : item.approvedAmount });

  return (
    <div className="border border-gray-200 rounded p-4 space-y-3 bg-white">
      <div className="grid grid-cols-4 gap-3">
        <Input label="Item Name" value={item.name} onChange={e => update('name', e.target.value)} />
        <Select label="Category" value={item.category} onChange={e => update('category', e.target.value)} options={BUDGET_CATEGORIES.filter(c => c.status === 'Active').map(c => ({ value: c.name, label: c.name }))} />
        <Input label="Unit" value={item.unit} onChange={e => update('unit', e.target.value)} placeholder="Box, Piece..." />
        <Input label="Participants" type="number" value={item.participants ?? ''} onChange={e => update('participants', Number(e.target.value))} />
      </div>
      <div className="grid grid-cols-4 gap-3 items-end">
        <Input label="Approved Qty" type="number" value={item.approvedQty} onChange={e => update('approvedQty', Number(e.target.value))} />
        <Input label="Approved Unit Price (VND)" type="number" value={item.approvedUnitPrice} onChange={e => update('approvedUnitPrice', Number(e.target.value))} />
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-slate-600 uppercase tracking-wide">Approved Amount</label>
          <div className="h-10 px-3 bg-gray-50 border border-gray-200 rounded flex items-center text-sm font-semibold text-slate-800">
            {amt.toLocaleString()} VND
          </div>
        </div>
        <div className="flex items-end">
          <button onClick={onRemove} className="h-10 px-3 text-sm text-red-600 hover:bg-red-50 rounded border border-red-200 transition-colors">Remove</button>
        </div>
      </div>
      <div>
        <label className="text-xs font-medium text-slate-600 uppercase tracking-wide block mb-1">Active Months</label>
        <div className="flex flex-wrap gap-1">
          {MONTHS.map(m => (
            <button
              key={m}
              type="button"
              onClick={() => {
                const months = item.activeMonths.includes(m) ? item.activeMonths.filter(x => x !== m) : [...item.activeMonths, m];
                onChange({ ...item, activeMonths: months });
              }}
              className={`px-2 py-1 text-xs rounded border transition-colors ${item.activeMonths.includes(m) ? 'bg-blue-600 text-white border-blue-600' : 'border-gray-300 text-slate-600 hover:border-blue-400'}`}
            >{m}</button>
          ))}
        </div>
      </div>
      <Input label="Notes" value={item.notes ?? ''} onChange={e => onChange({ ...item, notes: e.target.value })} placeholder="Optional notes..." />
    </div>
  );
}

export default function BudgetPlanForm() {
  const navigate = useNavigate();
  const { planId } = useParams();
  const { state, dispatch, toast } = useApp();
  const isEdit = !!planId;
  const existingPlan = isEdit ? state.budgetPlans.find(p => p.id === planId) : null;

  const [form, setForm] = useState({
    title: existingPlan?.title ?? '',
    club: existingPlan?.club ?? (state.role === 'club_owner' ? 'Badminton Club' : ''),
    cycle: 'FY 2026',
    type: existingPlan?.type ?? 'Annual',
    description: '',
    currency: 'VND',
  });
  const [sections, setSections] = useState<PlanSection[]>(existingPlan?.sections ?? []);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirmSubmit, setConfirmSubmit] = useState(false);

  const total = sections.flatMap(s => s.items).reduce((s, i) => s + i.approvedAmount, 0);

  const validate = () => {
    const e: Record<string, string> = {};
    if (!form.title.trim()) e.title = 'Plan title is required';
    if (!form.club) e.club = 'Club is required';
    const hasItems = sections.some(s => s.items.length > 0);
    if (!hasItems) e.items = 'At least one budget item is required';
    return e;
  };

  const addSection = (type: 'event' | 'club_usage') => {
    setSections(prev => [...prev, { id: uid(), type, name: type === 'event' ? 'New Event' : 'Club Usage', description: '', items: [] }]);
  };

  const updateSection = (id: string, field: keyof PlanSection, value: unknown) =>
    setSections(prev => prev.map(s => s.id === id ? { ...s, [field]: value } : s));

  const removeSection = (id: string) => setSections(prev => prev.filter(s => s.id !== id));

  const addItem = (sectionId: string) => {
    const item: BudgetItem = { id: uid(), name: '', category: 'Equipment', unit: '', approvedQty: 1, approvedUnitPrice: 0, approvedAmount: 0, activeMonths: [], notes: '' };
    setSections(prev => prev.map(s => s.id === sectionId ? { ...s, items: [...s.items, item] } : s));
  };

  const updateItem = (sectionId: string, item: BudgetItem) =>
    setSections(prev => prev.map(s => s.id === sectionId ? { ...s, items: s.items.map(i => i.id === item.id ? item : i) } : s));

  const removeItem = (sectionId: string, itemId: string) =>
    setSections(prev => prev.map(s => s.id === sectionId ? { ...s, items: s.items.filter(i => i.id !== itemId) } : s));

  const save = (submitForReview: boolean) => {
    if (submitForReview) {
      const e = validate();
      if (Object.keys(e).length) { setErrors(e); return; }
    }
    const status = submitForReview ? 'Submitted' : 'Draft';
    if (isEdit && existingPlan) {
      dispatch({ type: 'UPDATE_PLAN_STATUS', planId: existingPlan.id, status });
      toast(submitForReview ? 'Plan submitted for review' : 'Draft saved');
    } else {
      const newPlan = {
        id: uid(),
        ...form,
        type: form.type as 'Annual' | 'Ad Hoc',
        status: status as 'Draft' | 'Submitted',
        submittedAt: submitForReview ? '18 Aug 2026, 12:00' : null,
        submittedBy: submitForReview ? 'Sarah Lee' : null,
        createdBy: 'Sarah Lee',
        total,
        approvedAmount: 0,
        events: sections.filter(s => s.type === 'event').length,
        sections,
      };
      dispatch({ type: 'ADD_PLAN', plan: newPlan });
      toast(submitForReview ? 'Plan submitted for review' : 'Draft saved');
    }
    navigate('/budget/plans');
  };

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Budget Planning' }, { label: 'Budget Plans', href: '/budget/plans' }, { label: isEdit ? 'Edit Plan' : 'New Plan' }]}
        title={isEdit ? `Edit: ${existingPlan?.title}` : 'New Budget Plan'}
        subtitle="Complete all sections before submitting"
      />
      {errors.items && <div className="mb-4"><Alert type="error">{errors.items}</Alert></div>}

      {/* Plan Info */}
      <Card className="p-5 mb-5">
        <p className="text-sm font-semibold text-slate-800 mb-4">Plan Information</p>
        <div className="grid grid-cols-2 gap-4">
          <Input label="Plan Title" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} error={errors.title} className="col-span-2" />
          <Select label="Club" value={form.club} onChange={e => setForm(f => ({ ...f, club: e.target.value }))} options={CLUBS.map(c => ({ value: c.name, label: c.name }))} error={errors.club} placeholder="Select club" disabled={state.role === 'club_owner'} />
          <Select label="Planning Cycle" value={form.cycle} onChange={e => setForm(f => ({ ...f, cycle: e.target.value }))} options={[{ value: 'FY 2026', label: 'FY 2026' }]} />
          <Select label="Plan Type" value={form.type} onChange={e => setForm(f => ({ ...f, type: e.target.value as BudgetPlan['type'] }))} options={[{ value: 'Annual', label: 'Annual' }, { value: 'Ad Hoc', label: 'Ad Hoc' }]} />
          <Select label="Currency" value={form.currency} onChange={() => {}} options={[{ value: 'VND', label: 'VND' }]} />
          <Textarea label="Description" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} className="col-span-2" />
        </div>
      </Card>

      {/* Sections */}
      {sections.map(section => (
        <Card key={section.id} className="mb-5 overflow-hidden">
          <div className="px-5 py-4 bg-gray-50 border-b border-gray-200 flex items-start justify-between gap-4">
            <div className="flex-1 grid grid-cols-2 gap-3">
              <Input label={section.type === 'event' ? 'Event Name' : 'Club Usage Name'} value={section.name} onChange={e => updateSection(section.id, 'name', e.target.value)} />
              <Input label="Description" value={section.description} onChange={e => updateSection(section.id, 'description', e.target.value)} />
            </div>
            <button onClick={() => removeSection(section.id)} className="text-red-500 hover:text-red-700 mt-6 flex-shrink-0 text-xl leading-none">×</button>
          </div>
          <div className="p-5 space-y-3">
            {section.items.map(item => (
              <ItemRow key={item.id} item={item} onChange={i => updateItem(section.id, i)} onRemove={() => removeItem(section.id, item.id)} />
            ))}
            <Button variant="secondary" size="sm" onClick={() => addItem(section.id)}>+ Add Budget Item</Button>
          </div>
          <div className="px-5 py-3 border-t border-gray-100 bg-gray-50 flex justify-end">
            <span className="text-sm font-semibold text-slate-700">Section Subtotal: {formatVND(section.items.reduce((s, i) => s + i.approvedAmount, 0))}</span>
          </div>
        </Card>
      ))}

      {/* Add sections */}
      <Card className="p-5 mb-5">
        <p className="text-sm font-semibold text-slate-800 mb-3">Plan Structure</p>
        <div className="flex gap-3">
          <Button variant="secondary" onClick={() => addSection('event')}>+ Add Event</Button>
          <Button variant="secondary" onClick={() => addSection('club_usage')}>+ Add Club Usage</Button>
        </div>
      </Card>

      {/* Totals + Actions */}
      <Card className="p-5">
        <div className="flex items-center justify-between mb-5">
          <div>
            <p className="text-xs text-slate-500 uppercase tracking-wide">Plan Total</p>
            <p className="text-2xl font-semibold text-slate-900">{formatVND(total)}</p>
          </div>
        </div>
        <div className="flex gap-3">
          <Button variant="primary" onClick={() => setConfirmSubmit(true)}>Submit for Review</Button>
          <Button variant="secondary" onClick={() => save(false)}>Save Draft</Button>
          <Button variant="secondary" onClick={() => navigate('/budget/plans')}>Cancel</Button>
        </div>
      </Card>

      <ConfirmDialog
        open={confirmSubmit}
        title="Submit Plan for Review"
        message="Once submitted, the plan cannot be edited until the reviewer makes a decision. Are you sure you want to submit?"
        confirmLabel="Submit"
        variant="primary"
        onConfirm={() => { setConfirmSubmit(false); save(true); }}
        onCancel={() => setConfirmSubmit(false)}
      />
    </div>
  );
}
