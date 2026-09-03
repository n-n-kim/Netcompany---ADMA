import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { CLUBS, BUDGET_PLANS, type EventRecord } from '../../data/mock';
import { PageHeader, Button, Input, Select, Textarea, Card } from '../../components/ui';

export default function EventForm() {
  const navigate = useNavigate();
  const { eventId } = useParams();
  const { state, toast } = useApp();
  const isEdit = !!eventId;
  const existing = isEdit ? state.events.find(e => e.id === eventId) : null;

  const [form, setForm] = useState({
    name: existing?.name ?? '',
    club: existing?.club ?? (state.role === 'club_owner' ? 'Badminton Club' : ''),
    linkedPlan: existing?.linkedPlan ?? '',
    description: existing?.description ?? '',
    scheduleType: existing?.scheduleType ?? 'One-time',
    startDate: '',
    endDate: '',
    recurrence: 'Weekly',
    interval: '1',
    status: existing?.status ?? 'Draft',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validate = () => {
    const e: Record<string, string> = {};
    if (!form.name.trim()) e.name = 'Event name is required';
    if (!form.club) e.club = 'Club is required';
    return e;
  };

  const handleSave = (publish: boolean) => {
    const e = validate();
    if (Object.keys(e).length) { setErrors(e); return; }
    toast(publish ? 'Event published' : 'Event saved as draft');
    navigate('/events');
  };

  const approvedPlans = state.budgetPlans.filter(p => p.status === 'Approved');

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Events', href: '/events' }, { label: isEdit ? 'Edit Event' : 'New Event' }]}
        title={isEdit ? `Edit: ${existing?.name}` : 'Create Event'}
        subtitle="Set up the event schedule, description, and budget link"
      />
      <div className="space-y-5">
        <Card className="p-5">
          <p className="text-sm font-semibold text-slate-800 mb-4">Event Information</p>
          <div className="grid grid-cols-2 gap-4">
            <Input label="Event Name" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} error={errors.name} className="col-span-2" />
            <Select label="Club" value={form.club} onChange={e => setForm(f => ({ ...f, club: e.target.value }))} options={CLUBS.map(c => ({ value: c.name, label: c.name }))} error={errors.club} disabled={state.role === 'club_owner'} />
            <Select
              label="Linked Budget Plan"
              value={form.linkedPlan}
              onChange={e => setForm(f => ({ ...f, linkedPlan: e.target.value }))}
              options={approvedPlans.map(p => ({ value: p.title, label: p.title }))}
              placeholder="None"
            />
            <Textarea label="Description" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} className="col-span-2" />
            <Select
              label="Event Status"
              value={form.status}
              onChange={e => setForm(f => ({ ...f, status: e.target.value as EventRecord['status'] }))}
              options={['Draft', 'Published', 'In Progress', 'Completed', 'Cancelled'].map(s => ({ value: s, label: s }))}
            />
          </div>
        </Card>

        <Card className="p-5">
          <p className="text-sm font-semibold text-slate-800 mb-4">Schedule</p>
          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Schedule Type"
              value={form.scheduleType}
              onChange={e => setForm(f => ({ ...f, scheduleType: e.target.value as EventRecord['scheduleType'] }))}
              options={[{ value: 'One-time', label: 'One-time' }, { value: 'Recurring', label: 'Recurring' }]}
            />
            <div />
            <Input label="Start Date" type="date" value={form.startDate} onChange={e => setForm(f => ({ ...f, startDate: e.target.value }))} />
            <Input label="End Date" type="date" value={form.endDate} onChange={e => setForm(f => ({ ...f, endDate: e.target.value }))} />
            {form.scheduleType === 'Recurring' && (
              <>
                <Select
                  label="Recurrence Frequency"
                  value={form.recurrence}
                  onChange={e => setForm(f => ({ ...f, recurrence: e.target.value }))}
                  options={['Daily', 'Weekly', 'Monthly', 'Yearly'].map(r => ({ value: r, label: r }))}
                />
                <Input label="Interval" type="number" value={form.interval} onChange={e => setForm(f => ({ ...f, interval: e.target.value }))} hint={`Every ${form.interval} ${form.recurrence.toLowerCase()}(s)`} />
              </>
            )}
          </div>
        </Card>

        <div className="flex gap-3">
          <Button variant="primary" onClick={() => handleSave(true)}>Publish Event</Button>
          <Button variant="secondary" onClick={() => handleSave(false)}>Save Draft</Button>
          <Button variant="secondary" onClick={() => navigate('/events')}>Cancel</Button>
        </div>
      </div>
    </div>
  );
}
