import { useState } from 'react';
import { useApp } from '../context/AppContext';
import { formatVND, CLUB_SPENDING, INVOICES, BUDGET_PLANS, EVENTS, ACTION_LOGS } from '../data/mock';
import { PageHeader, Button, Card, KpiCard, StatsRow, Tabs, Table, Tr, Td, Badge, FilterBar, Select } from '../components/ui';
import { BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

const TABS = ['Executive Overview', 'Budget Plans', 'Approved vs Actual', 'Expenses', 'Events', 'Exceptions', 'Audit'];

const COLORS = ['#3B82F6', '#F59E0B', '#10B981', '#8B5CF6', '#EF4444'];

export default function Reports() {
  const { toast } = useApp();
  const [activeTab, setActiveTab] = useState('Executive Overview');
  const [cycleFilter, setCycleFilter] = useState('FY 2026');
  const [clubFilter, setClubFilter] = useState('');

  const totalApproved = CLUB_SPENDING.reduce((s, c) => s + c.approvedBudget, 0);
  const totalActual = CLUB_SPENDING.reduce((s, c) => s + c.actualSpending, 0);
  const totalUnplanned = CLUB_SPENDING.reduce((s, c) => s + c.unplannedActual, 0);

  const barData = CLUB_SPENDING.map(c => ({
    club: c.club.replace(' Club', ''),
    'Approved': Math.round(c.approvedBudget / 1000000),
    'Actual': Math.round(c.actualSpending / 1000000),
  }));

  const statusPie = [
    { name: 'Approved', value: BUDGET_PLANS.filter(p => p.status === 'Approved').length },
    { name: 'Submitted', value: BUDGET_PLANS.filter(p => p.status === 'Submitted').length },
    { name: 'Draft', value: BUDGET_PLANS.filter(p => p.status === 'Draft').length },
  ];

  const clubs = [...new Set(CLUB_SPENDING.map(c => c.club))];

  const handleExport = (type: string) => {
    toast(`Exporting ${type}...`);
  };

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Reporting' }]}
        title="Reporting"
        subtitle="FY 2026 consolidated reports"
        action={
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => handleExport('PDF')}>Export PDF</Button>
            <Button variant="secondary" onClick={() => handleExport('CSV')}>Export CSV</Button>
            <Button variant="secondary" onClick={() => handleExport('Print')}>Print</Button>
          </div>
        }
      />

      {/* Global filters */}
      <Card className="p-4 mb-5">
        <FilterBar>
          <Select label="Planning Cycle" value={cycleFilter} onChange={e => setCycleFilter(e.target.value)} options={[{ value: 'FY 2026', label: 'FY 2026' }]} />
          <Select label="Club" value={clubFilter} onChange={e => setClubFilter(e.target.value)} options={clubs.map(c => ({ value: c, label: c }))} placeholder="All clubs" />
        </FilterBar>
      </Card>

      <Card className="overflow-hidden">
        <div className="border-b border-gray-200 px-4 pt-2">
          <Tabs tabs={TABS} active={activeTab} onChange={setActiveTab} />
        </div>
        <div className="p-6">

          {activeTab === 'Executive Overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-3 lg:grid-cols-6 gap-4">
                <KpiCard label="Approved Plans" value={BUDGET_PLANS.filter(p => p.status === 'Approved').length} />
                <KpiCard label="Total Approved" value={`${Math.round(totalApproved / 1000000)}M VND`} />
                <KpiCard label="Total Actual" value={`${Math.round(totalActual / 1000000)}M VND`} highlight={totalActual > totalApproved ? 'danger' : 'success'} />
                <KpiCard label="Unplanned Actual" value={formatVND(totalUnplanned)} />
                <KpiCard label="Active Events" value={EVENTS.filter(e => e.status === 'In Progress').length} />
                <KpiCard label="Pending Reviews" value={BUDGET_PLANS.filter(p => p.status === 'Submitted').length} highlight="warning" />
              </div>
              <div className="grid grid-cols-3 gap-5">
                <Card className="col-span-2 p-5">
                  <p className="text-sm font-semibold text-slate-800 mb-4">Approved Budget vs. Actual Spending (Million VND)</p>
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={barData}>
                      <XAxis dataKey="club" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip formatter={(v: unknown) => `${v}M VND`} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Bar dataKey="Approved" fill="#3B82F6" radius={[2, 2, 0, 0]} />
                      <Bar dataKey="Actual" fill="#F59E0B" radius={[2, 2, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </Card>
                <Card className="p-5">
                  <p className="text-sm font-semibold text-slate-800 mb-4">Budget Plan Status</p>
                  <ResponsiveContainer width="100%" height={180}>
                    <PieChart>
                      <Pie data={statusPie} cx="50%" cy="50%" innerRadius={50} outerRadius={80} dataKey="value" label={({ name, value }) => `${name}: ${value}`} labelLine={false}>
                        {statusPie.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </Card>
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-700 mb-3">Recent Exceptions</p>
                <Table headers={['Type', 'Club', 'Detail', 'Severity']}>
                  <Tr><Td>Unplanned expense</Td><Td>Badminton Club</Td><Td>Court line tape — INV-2026-028</Td><Td><Badge status="Warning" /></Td></Tr>
                  <Tr><Td>Over-budget item</Td><Td>Badminton Club</Td><Td>Shuttlecocks: Actual exceeds approved</Td><Td><Badge status="Over Budget" /></Td></Tr>
                  <Tr><Td>Rejected invoice</Td><Td>Music Club</Td><Td>INV-2026-018 — missing itemization</Td><Td><Badge status="Rejected" /></Td></Tr>
                </Table>
              </div>
            </div>
          )}

          {activeTab === 'Budget Plans' && (
            <div>
              <StatsRow>
                <KpiCard label="Total Plans" value={BUDGET_PLANS.length} />
                <KpiCard label="Approved" value={BUDGET_PLANS.filter(p => p.status === 'Approved').length} highlight="success" />
                <KpiCard label="Submitted" value={BUDGET_PLANS.filter(p => p.status === 'Submitted').length} highlight="warning" />
                <KpiCard label="Total Approved Amount" value={formatVND(totalApproved)} />
              </StatsRow>
              <Table headers={['Club', 'Plan Title', 'Type', 'Total', 'Approved Amount', 'Status', 'Submitted At']}>
                {BUDGET_PLANS.map(plan => (
                  <Tr key={plan.id}>
                    <Td>{plan.club}</Td>
                    <Td><span className="font-medium">{plan.title}</span></Td>
                    <Td>{plan.type}</Td>
                    <Td>{formatVND(plan.total)}</Td>
                    <Td>{plan.approvedAmount > 0 ? formatVND(plan.approvedAmount) : '—'}</Td>
                    <Td><Badge status={plan.status} /></Td>
                    <Td><span className="text-xs text-slate-500">{plan.submittedAt ?? '—'}</span></Td>
                  </Tr>
                ))}
              </Table>
            </div>
          )}

          {activeTab === 'Approved vs Actual' && (
            <div className="space-y-5">
              <Card className="p-5">
                <p className="text-sm font-semibold text-slate-800 mb-4">Approved Budget vs. Actual Spending by Club (Million VND)</p>
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={barData} layout="vertical">
                    <XAxis type="number" tick={{ fontSize: 11 }} />
                    <YAxis type="category" dataKey="club" tick={{ fontSize: 11 }} width={100} />
                    <Tooltip formatter={(v: unknown) => `${v}M VND`} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="Approved" fill="#3B82F6" radius={[0, 2, 2, 0]} />
                    <Bar dataKey="Actual" fill="#F59E0B" radius={[0, 2, 2, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </Card>
              <Table headers={['Club', 'Approved Budget', 'Actual Spending', 'Unplanned Actual', 'Plan Status']}>
                {CLUB_SPENDING.map((c, i) => (
                  <Tr key={i}>
                    <Td><span className="font-medium">{c.club}</span></Td>
                    <Td>{formatVND(c.approvedBudget)}</Td>
                    <Td><span className={c.actualSpending > c.approvedBudget ? 'text-red-600 font-semibold' : 'font-medium'}>{formatVND(c.actualSpending)}</span></Td>
                    <Td><span className="text-purple-700">{formatVND(c.unplannedActual)}</span></Td>
                    <Td><Badge status={c.planStatus} /></Td>
                  </Tr>
                ))}
              </Table>
            </div>
          )}

          {activeTab === 'Expenses' && (
            <div>
              <StatsRow>
                <KpiCard label="Approved Invoices" value={INVOICES.filter(i => i.status === 'Approved').length} />
                <KpiCard label="Total Actual Spending" value={formatVND(totalActual)} />
                <KpiCard label="Unplanned Actual" value={formatVND(totalUnplanned)} />
                <KpiCard label="Pending Invoices" value={INVOICES.filter(i => i.status === 'Pending Review').length} highlight="warning" />
              </StatsRow>
              <div className="grid grid-cols-2 gap-5">
                <Card className="p-4">
                  <p className="text-sm font-semibold text-slate-700 mb-3">By Vendor</p>
                  {[{ vendor: 'Sports Arena', amount: 9000000 }, { vendor: 'Court Supplies Co.', amount: 800000 }, { vendor: 'Sports World', amount: 11000000 }].map((v, i) => (
                    <div key={i} className="flex justify-between py-1.5 border-b border-gray-50 text-sm last:border-0">
                      <span className="text-slate-700">{v.vendor}</span>
                      <span className="font-medium">{formatVND(v.amount)}</span>
                    </div>
                  ))}
                </Card>
                <Card className="p-4">
                  <p className="text-sm font-semibold text-slate-700 mb-3">By Category</p>
                  {[{ cat: 'Equipment', amount: 19800000 }, { cat: 'Operational', amount: 800000 }].map((c, i) => (
                    <div key={i} className="flex justify-between py-1.5 border-b border-gray-50 text-sm last:border-0">
                      <span className="text-slate-700">{c.cat}</span>
                      <span className="font-medium">{formatVND(c.amount)}</span>
                    </div>
                  ))}
                </Card>
              </div>
              <div className="mt-4">
                <Table headers={['Invoice', 'Club', 'Vendor', 'Total', 'Status', 'Approved By']}>
                  {INVOICES.map(inv => (
                    <Tr key={inv.id}>
                      <Td><span className="font-mono text-xs font-semibold text-blue-700">{inv.number}</span></Td>
                      <Td>{inv.club}</Td>
                      <Td>{inv.vendor}</Td>
                      <Td>{formatVND(inv.declaredTotal)}</Td>
                      <Td><Badge status={inv.status} /></Td>
                      <Td>{inv.reviewedBy ?? '—'}</Td>
                    </Tr>
                  ))}
                </Table>
              </div>
            </div>
          )}

          {activeTab === 'Events' && (
            <div>
              <StatsRow>
                <KpiCard label="Total Events" value={EVENTS.length} />
                <KpiCard label="In Progress" value={EVENTS.filter(e => e.status === 'In Progress').length} />
                <KpiCard label="Upcoming" value={EVENTS.filter(e => e.status === 'Published').length} />
                <KpiCard label="Task Completion" value="66%" />
              </StatsRow>
              <Table headers={['Event', 'Club', 'Status', 'Milestones', 'Tasks Done', 'Contributors']}>
                {EVENTS.map(ev => (
                  <Tr key={ev.id}>
                    <Td><span className="font-medium">{ev.name}</span></Td>
                    <Td>{ev.club}</Td>
                    <Td><Badge status={ev.status} /></Td>
                    <Td>{ev.milestones.filter(m => m.status === 'Completed').length}/{ev.milestones.length}</Td>
                    <Td>{ev.tasks.filter(t => t.status === 'Completed').length}/{ev.tasks.length}</Td>
                    <Td>{ev.contributors.length}</Td>
                  </Tr>
                ))}
              </Table>
            </div>
          )}

          {activeTab === 'Exceptions' && (
            <div>
              <StatsRow>
                <KpiCard label="Unplanned Expenses" value={3} highlight="warning" />
                <KpiCard label="Over-budget Items" value={2} highlight="danger" />
                <KpiCard label="Rejected Invoices" value={INVOICES.filter(i => i.status === 'Rejected').length} />
                <KpiCard label="Total Exceptions" value={6} />
              </StatsRow>
              <Table headers={['Type', 'Club', 'Entity', 'Detail', 'Action']}>
                {[
                  { type: 'Unplanned Expense', club: 'Badminton Club', entity: 'INV-2026-028', detail: 'Court line tape — no planned budget item', badge: 'Warning' },
                  { type: 'Over-budget Item', club: 'Badminton Club', entity: 'INV-2026-031', detail: 'Shuttlecocks: Actual 2,000,000 vs Approved 1,000,000', badge: 'Over Budget' },
                  { type: 'Over-budget Club', club: 'Badminton Club', entity: 'bp1', detail: 'Total Actual Spending 11,800,000 exceeds Approved 11,000,000', badge: 'Over Budget' },
                  { type: 'Rejected Invoice', club: 'Music Club', entity: 'INV-2026-018', detail: 'Missing itemized breakdown', badge: 'Rejected' },
                  { type: 'Over-budget Club', club: 'Music Club', entity: 'bp3', detail: 'Total Actual 19,250,000 exceeds Approved 18,000,000', badge: 'Over Budget' },
                ].map((e, i) => (
                  <Tr key={i}>
                    <Td><span className="text-sm">{e.type}</span></Td>
                    <Td>{e.club}</Td>
                    <Td><span className="font-mono text-xs text-slate-600">{e.entity}</span></Td>
                    <Td><span className="text-slate-500">{e.detail}</span></Td>
                    <Td><Badge status={e.badge} /></Td>
                  </Tr>
                ))}
              </Table>
            </div>
          )}

          {activeTab === 'Audit' && (
            <div>
              <Table headers={['Date & Time', 'User', 'Action', 'Entity', 'Details']}>
                {ACTION_LOGS.map(l => (
                  <Tr key={l.id}>
                    <Td><span className="text-xs text-slate-500 whitespace-nowrap">{l.dateTime}</span></Td>
                    <Td><span className="font-medium">{l.admin}</span></Td>
                    <Td>{l.action}</Td>
                    <Td><span className="font-mono text-xs">{l.entity}</span></Td>
                    <Td><span className="text-slate-500">{l.details}</span></Td>
                  </Tr>
                ))}
              </Table>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
