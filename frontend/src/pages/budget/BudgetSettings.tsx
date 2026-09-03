import { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { PLANNING_CYCLE, ACTION_LOGS } from '../../data/mock';
import { PageHeader, Button, Card, Input, Alert, ConfirmDialog, KpiCard, Badge, TimelineEntry } from '../../components/ui';

export default function BudgetSettings() {
  const { toast } = useApp();
  const [openDate, setOpenDate] = useState('2026-10-01');
  const [closeDate, setCloseDate] = useState('2026-10-31');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirmAction, setConfirmAction] = useState<'start' | 'end' | null>(null);

  const validate = () => {
    const e: Record<string, string> = {};
    if (!openDate) e.openDate = 'Open date is required';
    if (!closeDate) e.closeDate = 'Close date is required';
    if (openDate && closeDate && closeDate <= openDate) e.closeDate = 'Close date must be after open date';
    return e;
  };

  const handleSave = () => {
    const e = validate();
    if (Object.keys(e).length) { setErrors(e); return; }
    setErrors({});
    toast('Planning schedule saved');
  };

  const handleInstantAction = (action: 'start' | 'end') => {
    setConfirmAction(null);
    toast(`Planning cycle ${action === 'start' ? 'started' : 'ended'} immediately`);
  };

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Budget Planning' }, { label: 'Settings' }]}
        title="Budget Plan Settings"
        subtitle="Configure the annual planning window and cycle status"
      />
      <div className="grid grid-cols-3 gap-5">
        <div className="col-span-2 space-y-5">
          {/* Current Status */}
          <Card className="p-5">
            <p className="text-sm font-semibold text-slate-800 mb-4">Current Cycle Status</p>
            <div className="grid grid-cols-3 gap-4">
              <div>
                <p className="text-xs text-slate-500 uppercase tracking-wide mb-1">Status</p>
                <Badge status={PLANNING_CYCLE.status} />
              </div>
              <div>
                <p className="text-xs text-slate-500 uppercase tracking-wide mb-1">Open Date</p>
                <p className="text-sm font-medium">{PLANNING_CYCLE.openDate}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 uppercase tracking-wide mb-1">Close Date</p>
                <p className="text-sm font-medium">{PLANNING_CYCLE.closeDate}</p>
              </div>
            </div>
          </Card>

          {/* Schedule Form */}
          <Card className="p-5">
            <p className="text-sm font-semibold text-slate-800 mb-4">Annual Planning Window — FY 2027</p>
            <div className="grid grid-cols-2 gap-4 mb-5">
              <Input
                label="Scheduled Open Date"
                type="date"
                value={openDate}
                onChange={e => setOpenDate(e.target.value)}
                error={errors.openDate}
              />
              <Input
                label="Scheduled Close Date"
                type="date"
                value={closeDate}
                onChange={e => setCloseDate(e.target.value)}
                error={errors.closeDate}
              />
            </div>
            <div className="flex gap-2">
              <Button variant="primary" onClick={handleSave}>Save Schedule</Button>
              <Button variant="secondary" onClick={() => { setOpenDate('2026-10-01'); setCloseDate('2026-10-31'); setErrors({}); }}>Clear</Button>
            </div>
          </Card>

          {/* Instant Actions */}
          <Card className="p-5">
            <p className="text-sm font-semibold text-slate-800 mb-2">Instant Actions</p>
            <p className="text-xs text-slate-500 mb-4">Override the schedule and change the cycle status immediately.</p>
            <Alert type="warning">
              These actions take effect immediately and cannot be undone without manually resetting the schedule.
            </Alert>
            <div className="flex gap-3 mt-4">
              <Button variant="primary" onClick={() => setConfirmAction('start')}>Start Now</Button>
              <Button variant="destructive" onClick={() => setConfirmAction('end')}>End Now</Button>
            </div>
          </Card>
        </div>

        {/* Side panel */}
        <div className="space-y-5">
          <Card className="p-5">
            <p className="text-sm font-semibold text-slate-800 mb-3">Latest Plan Summary</p>
            <div className="space-y-2 text-sm">
              {[
                { label: 'Total Plans', value: '5' },
                { label: 'Approved', value: '4' },
                { label: 'Submitted', value: '1' },
                { label: 'Total Approved Budget', value: '89,000,000 VND' },
              ].map(item => (
                <div key={item.label} className="flex justify-between">
                  <span className="text-slate-500">{item.label}</span>
                  <span className="font-medium text-slate-800">{item.value}</span>
                </div>
              ))}
            </div>
          </Card>
          <Card className="p-5">
            <p className="text-sm font-semibold text-slate-800 mb-3">Recent Setting Changes</p>
            <div className="space-y-1">
              {ACTION_LOGS.slice(0, 3).map((l, i) => (
                <TimelineEntry key={l.id} title={l.action} sub={l.admin} time={l.dateTime} last={i === 2} />
              ))}
            </div>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={confirmAction === 'start'}
        title="Start Planning Cycle Now"
        message="This will immediately open the planning window for all clubs. Club Owners will be able to submit budget plans right away. Are you sure?"
        confirmLabel="Start Now"
        variant="primary"
        onConfirm={() => handleInstantAction('start')}
        onCancel={() => setConfirmAction(null)}
      />
      <ConfirmDialog
        open={confirmAction === 'end'}
        title="End Planning Cycle Now"
        message="This will immediately close the planning window. No new plans can be submitted after this. Are you sure?"
        confirmLabel="End Now"
        variant="danger"
        onConfirm={() => handleInstantAction('end')}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
}
