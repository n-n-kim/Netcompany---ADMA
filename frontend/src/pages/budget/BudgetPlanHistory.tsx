import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { PageHeader, Card, Table, Tr, Td, Badge, Button, Drawer } from '../../components/ui';

const HISTORY = [
  { version: 3, date: '28 Oct 2025, 14:30', changedBy: 'Sarah Lee', action: 'Submitted', status: 'Submitted', fieldsChanged: 'Status', description: 'Plan submitted for review' },
  { version: 2, date: '26 Oct 2025, 11:00', changedBy: 'Sarah Lee', action: 'Edited', status: 'Draft', fieldsChanged: 'Budget Items', description: 'Updated shuttlecock quantity from 8 to 10 boxes' },
  { version: 1, date: '25 Oct 2025, 09:00', changedBy: 'Sarah Lee', action: 'Created', status: 'Draft', fieldsChanged: 'All fields', description: 'Initial draft created' },
];

export default function BudgetPlanHistory() {
  const { planId } = useParams();
  const { state } = useApp();
  const navigate = useNavigate();
  const [compareDrawer, setCompareDrawer] = useState(false);
  const plan = state.budgetPlans.find(p => p.id === planId);

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Budget Planning' }, { label: 'Budget Plans', href: '/budget/plans' }, { label: plan?.title ?? '', href: `/budget/plans/${planId}` }, { label: 'History' }]}
        title="Plan Revision History"
        subtitle="Read-only audit trail of all plan changes"
        action={<Button variant="secondary" onClick={() => setCompareDrawer(true)}>Compare Versions</Button>}
      />
      <Card className="overflow-hidden">
        <Table headers={['Version', 'Date', 'Changed By', 'Action', 'Fields Changed', 'Status', 'Description']}>
          {HISTORY.map(h => (
            <Tr key={h.version}>
              <Td><span className="font-mono text-xs font-semibold text-slate-600">v{h.version}</span></Td>
              <Td><span className="text-slate-500 text-xs">{h.date}</span></Td>
              <Td><span className="font-medium">{h.changedBy}</span></Td>
              <Td><span className="text-sm">{h.action}</span></Td>
              <Td><span className="text-slate-500">{h.fieldsChanged}</span></Td>
              <Td><Badge status={h.status} /></Td>
              <Td><span className="text-slate-500">{h.description}</span></Td>
            </Tr>
          ))}
        </Table>
      </Card>

      <Drawer open={compareDrawer} onClose={() => setCompareDrawer(false)} title="Compare Versions">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-xs text-slate-500 uppercase font-medium">Version A</label>
              <select className="h-10 px-3 border border-gray-300 rounded text-sm bg-white">
                {HISTORY.map(h => <option key={h.version}>v{h.version} — {h.date}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-slate-500 uppercase font-medium">Version B</label>
              <select className="h-10 px-3 border border-gray-300 rounded text-sm bg-white">
                {HISTORY.map(h => <option key={h.version}>v{h.version} — {h.date}</option>)}
              </select>
            </div>
          </div>
          <div className="border border-gray-200 rounded p-4 space-y-2">
            <div className="flex gap-2">
              <span className="w-40 text-xs text-slate-500 uppercase font-medium">Field</span>
              <span className="flex-1 text-xs text-slate-500 uppercase font-medium">v1</span>
              <span className="flex-1 text-xs text-slate-500 uppercase font-medium">v3</span>
            </div>
            {[
              { field: 'Shuttlecock Qty', v1: '8 boxes', v3: '10 boxes' },
              { field: 'Shuttlecock Amount', v1: '800,000 VND', v3: '1,000,000 VND' },
              { field: 'Plan Total', v1: '10,800,000 VND', v3: '11,000,000 VND' },
            ].map(row => (
              <div key={row.field} className="flex gap-2 py-1.5 border-t border-gray-100 text-sm">
                <span className="w-40 font-medium text-slate-700">{row.field}</span>
                <span className="flex-1 text-red-600 line-through">{row.v1}</span>
                <span className="flex-1 text-green-700 font-medium">{row.v3}</span>
              </div>
            ))}
          </div>
        </div>
      </Drawer>
    </div>
  );
}
