import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { formatVND, CLUB_SPENDING, INVOICES, BUDGET_PLANS, EVENTS, ACTION_LOGS, CLUBS, USERS, SYSTEM_PARAMETERS } from '../data/mock';
import { KpiCard, StatsRow, Card, PageHeader, Badge, Table, Tr, Td, Alert, ApprovedVsActual } from '../components/ui';
import { BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer } from 'recharts';

export default function Dashboard() {
  const { state } = useApp();
  const navigate = useNavigate();
  const { role } = state;

  if (role === 'chairman') return <ChairmanDashboard />;
  if (role === 'financial_controller') return <FinancialControllerDashboard />;
  if (role === 'system_admin') return <AdminDashboard />;
  return <ClubDashboard />;
}

function ChairmanDashboard() {
  const navigate = useNavigate();
  const totalApproved = CLUB_SPENDING.reduce((s, c) => s + c.approvedBudget, 0);
  const totalActual = CLUB_SPENDING.reduce((s, c) => s + c.actualSpending, 0);
  const pendingPlans = BUDGET_PLANS.filter(p => p.status === 'Submitted').length;
  const pendingInvoices = INVOICES.filter(i => i.status === 'Pending Review').length;

  const chartData = CLUB_SPENDING.map(c => ({
    club: c.club.replace(' Club', ''),
    'Approved Budget': Math.round(c.approvedBudget / 1000000),
    'Actual Spending': Math.round(c.actualSpending / 1000000),
  }));

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Dashboard' }]}
        title="Dashboard"
        subtitle="FY 2026 overview — all clubs"
      />
      <StatsRow>
        <KpiCard label="Clubs" value={CLUBS.length} />
        <KpiCard label="Total Approved Budget" value={formatVND(totalApproved)} />
        <KpiCard label="Total Actual Spending" value={formatVND(totalActual)} highlight={totalActual > totalApproved ? 'danger' : 'success'} />
        <KpiCard label="Pending Approvals" value={pendingPlans + pendingInvoices} sub={`${pendingPlans} plans · ${pendingInvoices} invoices`} highlight={pendingPlans + pendingInvoices > 0 ? 'warning' : undefined} />
      </StatsRow>

      <div className="grid grid-cols-3 gap-5">
        {/* Bar Chart */}
        <Card className="col-span-2 p-5">
          <p className="text-sm font-semibold text-slate-800 mb-4">Approved Budget vs. Actual Spending by Club (Million VND)</p>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={chartData} barGap={2}>
              <XAxis dataKey="club" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: unknown) => `${v}M VND`} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="Approved Budget" fill="#3B82F6" radius={[2, 2, 0, 0]} />
              <Bar dataKey="Actual Spending" fill="#F59E0B" radius={[2, 2, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        {/* Pending tasks */}
        <Card className="p-5">
          <p className="text-sm font-semibold text-slate-800 mb-3">Pending Reviews</p>
          <div className="space-y-2">
            {BUDGET_PLANS.filter(p => p.status === 'Submitted').map(p => (
              <button key={p.id} onClick={() => navigate(`/review/budget-plans/${p.id}`)} className="w-full text-left p-2.5 border border-gray-100 rounded hover:border-blue-200 hover:bg-blue-50 transition-colors">
                <p className="text-xs font-medium text-slate-800">{p.title}</p>
                <div className="flex items-center justify-between mt-1">
                  <span className="text-xs text-slate-500">{p.club}</span>
                  <Badge status={p.status} />
                </div>
              </button>
            ))}
            {INVOICES.filter(i => i.status === 'Pending Review').slice(0, 2).map(inv => (
              <button key={inv.id} onClick={() => navigate(`/expenses/review/${inv.id}`)} className="w-full text-left p-2.5 border border-gray-100 rounded hover:border-blue-200 hover:bg-blue-50 transition-colors">
                <p className="text-xs font-medium text-slate-800">{inv.number}</p>
                <div className="flex items-center justify-between mt-1">
                  <span className="text-xs text-slate-500">{inv.club}</span>
                  <Badge status="Pending Review" />
                </div>
              </button>
            ))}
          </div>
        </Card>

        {/* Club Spending */}
        <Card className="col-span-2 overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
            <p className="text-sm font-semibold text-slate-800">Club Spending Status</p>
            <button onClick={() => navigate('/expenses/overview')} className="text-xs text-blue-600 hover:underline">View all →</button>
          </div>
          <Table headers={['Club', 'Approved Budget', 'Actual Spending', 'Status', 'Plan Status']}>
            {CLUB_SPENDING.map((c, i) => (
              <Tr key={i} onClick={() => navigate(`/expenses/clubs/${c.club.toLowerCase().replace(/\s+/g, '-')}`)}>
                <Td><span className="font-medium text-slate-800">{c.club}</span></Td>
                <Td>{formatVND(c.approvedBudget)}</Td>
                <Td>
                  <span className={c.actualSpending > c.approvedBudget ? 'text-red-600 font-semibold' : 'text-slate-700'}>
                    {formatVND(c.actualSpending)}
                  </span>
                </Td>
                <Td><Badge status={c.actualSpending > c.approvedBudget ? 'Over Budget' : 'On Track'} /></Td>
                <Td><Badge status={c.planStatus} /></Td>
              </Tr>
            ))}
          </Table>
        </Card>

        {/* Quick links */}
        <Card className="p-5">
          <p className="text-sm font-semibold text-slate-800 mb-3">Quick Links</p>
          <div className="space-y-2">
            {[
              { label: 'Budget Approval Queue', path: '/review/budget-plans' },
              { label: 'Expense Overview', path: '/expenses/overview' },
              { label: 'Reporting', path: '/reports' },
              { label: 'Budget Settings', path: '/budget/settings' },
            ].map(l => (
              <button key={l.path} onClick={() => navigate(l.path)} className="w-full text-left px-3 py-2.5 border border-gray-200 rounded text-sm text-blue-600 hover:bg-blue-50 hover:border-blue-300 transition-colors">
                {l.label} →
              </button>
            ))}
          </div>
        </Card>

        {/* Recent Activity */}
        <Card className="col-span-3 overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100">
            <p className="text-sm font-semibold text-slate-800">Recent Activity</p>
          </div>
          <Table headers={['Time', 'Actor', 'Action', 'Entity', 'Details']}>
            {ACTION_LOGS.slice(0, 5).map(l => (
              <Tr key={l.id}>
                <Td><span className="text-slate-500 whitespace-nowrap">{l.dateTime}</span></Td>
                <Td><span className="font-medium">{l.admin}</span></Td>
                <Td>{l.action}</Td>
                <Td><span className="font-mono text-xs text-slate-600">{l.entity}</span></Td>
                <Td><span className="text-slate-500">{l.details}</span></Td>
              </Tr>
            ))}
          </Table>
        </Card>
      </div>
    </div>
  );
}

function FinancialControllerDashboard() {
  const navigate = useNavigate();
  const pending = INVOICES.filter(i => i.status === 'Pending Review');
  const pendingAmount = pending.reduce((s, i) => s + i.declaredTotal, 0);
  const withUnplanned = pending.filter(i => i.items.some(it => it.budgetPlanItem === null)).length;
  const oldest = pending[pending.length - 1];

  return (
    <div>
      <PageHeader breadcrumbs={[{ label: 'Dashboard' }]} title="Dashboard" subtitle="Financial Controller — expense review overview" />
      <StatsRow>
        <KpiCard label="Pending Invoices" value={pending.length} highlight="warning" />
        <KpiCard label="Pending Amount" value={formatVND(pendingAmount)} />
        <KpiCard label="With Unplanned Items" value={withUnplanned} />
        <KpiCard label="Oldest Waiting" value={oldest?.submittedAt?.split(',')[0] ?? '—'} />
      </StatsRow>
      <div className="grid grid-cols-2 gap-5">
        <Card className="overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 flex justify-between items-center">
            <p className="text-sm font-semibold text-slate-800">Pending Invoice Queue</p>
            <button onClick={() => navigate('/expenses/review')} className="text-xs text-blue-600 hover:underline">View all →</button>
          </div>
          <Table headers={['Invoice', 'Club', 'Vendor', 'Total', 'Action']}>
            {pending.map(inv => (
              <Tr key={inv.id}>
                <Td><span className="font-mono text-xs font-semibold text-blue-700">{inv.number}</span></Td>
                <Td>{inv.club}</Td>
                <Td>{inv.vendor}</Td>
                <Td>{formatVND(inv.declaredTotal)}</Td>
                <Td>
                  <button onClick={() => navigate(`/expenses/review/${inv.id}`)} className="text-xs text-blue-600 hover:underline font-medium">Review →</button>
                </Td>
              </Tr>
            ))}
          </Table>
        </Card>
        <div className="space-y-5">
          <Card className="p-5">
            <p className="text-sm font-semibold text-slate-800 mb-3">Approved Budget vs. Actual Spending</p>
            {CLUB_SPENDING.filter(c => c.approvedBudget > 0).map((c, i) => (
              <div key={i} className="mb-3">
                <ApprovedVsActual approved={c.approvedBudget} actual={c.actualSpending} label={c.club} />
              </div>
            ))}
          </Card>
          <Card className="p-5">
            <p className="text-sm font-semibold text-slate-800 mb-2">Quick Links</p>
            <div className="space-y-2">
              <button onClick={() => navigate('/expenses/review')} className="w-full text-left px-3 py-2.5 border border-gray-200 rounded text-sm text-blue-600 hover:bg-blue-50 transition-colors">Invoice Review Queue →</button>
              <button onClick={() => navigate('/expenses/overview')} className="w-full text-left px-3 py-2.5 border border-gray-200 rounded text-sm text-blue-600 hover:bg-blue-50 transition-colors">Expense Overview →</button>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

function ClubDashboard() {
  const { state } = useApp();
  const navigate = useNavigate();
  const isOwner = state.role === 'club_owner';
  const club = CLUB_SPENDING[0]; // Badminton Club
  const plan = BUDGET_PLANS[0];
  const upcoming = EVENTS.filter(e => e.status === 'Published');
  const clubInvoices = INVOICES.filter(i => i.club === 'Badminton Club');
  const pendingInv = clubInvoices.filter(i => i.status === 'Pending Review');

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Dashboard' }]}
        title="Dashboard"
        subtitle={`Badminton Club — ${state.role === 'contributor' ? 'Contributor' : 'Club Owner'} view`}
      />
      <StatsRow>
        <KpiCard label="Budget Plan Status" value={plan.status} />
        <KpiCard label="Approved Budget" value={formatVND(club.approvedBudget)} />
        <KpiCard label="Actual Spending" value={formatVND(club.actualSpending)} highlight={club.actualSpending > club.approvedBudget ? 'danger' : 'success'} />
        <KpiCard label="Pending Invoices" value={pendingInv.length} highlight={pendingInv.length > 0 ? 'warning' : undefined} />
      </StatsRow>
      <div className="grid grid-cols-3 gap-5">
        <Card className="p-5">
          <p className="text-sm font-semibold text-slate-800 mb-3">Quick Actions</p>
          <div className="space-y-2">
            <button onClick={() => navigate('/budget/plans/bp1')} className="w-full text-left px-3 py-2.5 border border-gray-200 rounded text-sm text-slate-700 bg-slate-50 hover:bg-slate-100 transition-colors font-medium">View Budget Plan</button>
            <button onClick={() => navigate('/expenses/new')} className="w-full text-left px-3 py-2.5 border border-gray-200 rounded text-sm text-slate-700 hover:bg-gray-50 transition-colors">Record Expense</button>
            {isOwner && <button onClick={() => navigate('/events/new')} className="w-full text-left px-3 py-2.5 border border-gray-200 rounded text-sm text-slate-700 hover:bg-gray-50 transition-colors">Create Event</button>}
          </div>
        </Card>
        <Card className="col-span-2 overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 flex justify-between items-center">
            <p className="text-sm font-semibold text-slate-800">My Expenses</p>
            <button onClick={() => navigate('/expenses')} className="text-xs text-blue-600 hover:underline">View all →</button>
          </div>
          <Table headers={['Invoice', 'Vendor', 'Total', 'Status']}>
            {clubInvoices.slice(0, 4).map(inv => (
              <Tr key={inv.id} onClick={() => navigate(`/expenses/${inv.id}`)}>
                <Td><span className="font-mono text-xs font-semibold text-blue-700">{inv.number}</span></Td>
                <Td>{inv.vendor}</Td>
                <Td>{formatVND(inv.declaredTotal)}</Td>
                <Td><Badge status={inv.status} /></Td>
              </Tr>
            ))}
          </Table>
        </Card>
        <Card className="col-span-3 overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 flex justify-between items-center">
            <p className="text-sm font-semibold text-slate-800">Upcoming Events</p>
            <button onClick={() => navigate('/events')} className="text-xs text-blue-600 hover:underline">View all →</button>
          </div>
          <Table headers={['Event', 'Club', 'Schedule', 'Status']}>
            {EVENTS.filter(e => e.club === 'Badminton Club').map(ev => (
              <Tr key={ev.id} onClick={() => navigate(`/events/${ev.id}`)}>
                <Td><span className="font-medium">{ev.name}</span></Td>
                <Td>{ev.club}</Td>
                <Td>{ev.startDate} – {ev.endDate}</Td>
                <Td><Badge status={ev.status} /></Td>
              </Tr>
            ))}
          </Table>
        </Card>
      </div>
    </div>
  );
}

function AdminDashboard() {
  const navigate = useNavigate();
  const activeUsers = USERS.filter(u => u.status === 'Active').length;
  const disabledUsers = USERS.filter(u => u.status === 'Inactive').length;

  return (
    <div>
      <PageHeader breadcrumbs={[{ label: 'Dashboard' }]} title="Dashboard" subtitle="System Administrator overview" />
      <StatsRow>
        <KpiCard label="Active Clubs" value={CLUBS.filter(c => c.status === 'Active').length} />
        <KpiCard label="Active Users" value={activeUsers} />
        <KpiCard label="Disabled Users" value={disabledUsers} highlight={disabledUsers > 0 ? 'warning' : undefined} />
        <KpiCard label="System Parameters" value={SYSTEM_PARAMETERS.length} />
      </StatsRow>
      <div className="grid grid-cols-2 gap-5">
        <Card className="overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 flex justify-between items-center">
            <p className="text-sm font-semibold text-slate-800">Recent Administrative Actions</p>
            <button onClick={() => navigate('/admin/action-log')} className="text-xs text-blue-600 hover:underline">View log →</button>
          </div>
          <Table headers={['Time', 'Admin', 'Action', 'Entity']}>
            {ACTION_LOGS.slice(0, 5).map(l => (
              <Tr key={l.id}>
                <Td><span className="text-slate-500 text-xs">{l.dateTime}</span></Td>
                <Td><span className="font-medium text-sm">{l.admin}</span></Td>
                <Td><span className="text-sm">{l.action}</span></Td>
                <Td><span className="font-mono text-xs">{l.entity}</span></Td>
              </Tr>
            ))}
          </Table>
        </Card>
        <div className="space-y-5">
          <Card className="p-5">
            <p className="text-sm font-semibold text-slate-800 mb-3">Quick Links</p>
            <div className="space-y-2">
              {[
                { label: 'Manage Clubs', path: '/admin/clubs' },
                { label: 'Manage Users', path: '/admin/users' },
                { label: 'Roles & Permissions', path: '/admin/roles' },
                { label: 'System Parameters', path: '/admin/parameters' },
              ].map(l => (
                <button key={l.path} onClick={() => navigate(l.path)} className="w-full text-left px-3 py-2.5 border border-gray-200 rounded text-sm text-blue-600 hover:bg-blue-50 transition-colors">{l.label} →</button>
              ))}
            </div>
          </Card>
          <Alert type="warning">
            <p className="text-sm font-medium">Configuration reminder</p>
            <p className="text-xs mt-1">Budget planning window for FY 2027 has not been configured yet.</p>
          </Alert>
        </div>
      </div>
    </div>
  );
}
