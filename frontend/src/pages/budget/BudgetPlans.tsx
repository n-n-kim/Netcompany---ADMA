import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { formatVND } from '../../data/mock';
import { PageHeader, Button, SearchInput, Select, FilterBar, Card, Table, Tr, Td, Badge, KpiCard, StatsRow, Tabs } from '../../components/ui';

const STATUS_TABS = ['All', 'Draft', 'Submitted', 'Changes Requested', 'Approved', 'Rejected'];

export default function BudgetPlans() {
  const { state } = useApp();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState('All');
  const [clubFilter, setClubFilter] = useState('');
  const canCreate = state.role === 'club_owner' || state.role === 'contributor';

  const plans = state.budgetPlans.filter(p => {
    const matchSearch = p.title.toLowerCase().includes(search.toLowerCase()) || p.club.toLowerCase().includes(search.toLowerCase());
    const matchTab = activeTab === 'All' || p.status === activeTab;
    const matchClub = !clubFilter || p.club === clubFilter;
    return matchSearch && matchTab && matchClub;
  });

  const totalApproved = state.budgetPlans.filter(p => p.status === 'Approved').reduce((s, p) => s + p.approvedAmount, 0);
  const pendingAmount = state.budgetPlans.filter(p => p.status === 'Submitted').reduce((s, p) => s + p.total, 0);
  const clubsSubmitted = new Set(state.budgetPlans.filter(p => p.status === 'Submitted' || p.status === 'Approved').map(p => p.club)).size;

  const clubs = [...new Set(state.budgetPlans.map(p => p.club))];

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Budget Planning' }, { label: 'Budget Plans' }]}
        title="Budget Plans"
        subtitle="FY 2026 planning cycle"
        action={canCreate ? <Button variant="primary" onClick={() => navigate('/budget/plans/new')}>+ New Budget Plan</Button> : undefined}
      />
      <StatsRow>
        <KpiCard label="Total Plans" value={state.budgetPlans.length} />
        <KpiCard label="Approved Amount" value={formatVND(totalApproved)} highlight="success" />
        <KpiCard label="Pending Review" value={formatVND(pendingAmount)} highlight={pendingAmount > 0 ? 'warning' : undefined} />
        <KpiCard label="Clubs Submitted" value={clubsSubmitted} />
      </StatsRow>

      <Card className="overflow-hidden">
        <div className="border-b border-gray-200 px-4 pt-2">
          <Tabs tabs={STATUS_TABS} active={activeTab} onChange={setActiveTab} />
        </div>
        <div className="p-4 border-b border-gray-100">
          <FilterBar>
            <SearchInput value={search} onChange={setSearch} placeholder="Search by title or club..." />
            <Select
              options={clubs.map(c => ({ value: c, label: c }))}
              placeholder="All clubs"
              value={clubFilter}
              onChange={e => setClubFilter(e.target.value)}
            />
          </FilterBar>
        </div>
        <Table headers={['Club', 'Plan Title', 'Type', 'Events', 'Total', 'Status', 'Submitted At', 'Action']}>
          {plans.map(plan => (
            <Tr key={plan.id} onClick={() => navigate(`/budget/plans/${plan.id}`)}>
              <Td><span className="font-medium">{plan.club}</span></Td>
              <Td>
                <span className="text-blue-700 font-medium hover:underline">{plan.title}</span>
              </Td>
              <Td><span className="text-xs px-2 py-0.5 bg-gray-100 rounded text-slate-600">{plan.type}</span></Td>
              <Td>{plan.events}</Td>
              <Td><span className="font-medium">{formatVND(plan.total)}</span></Td>
              <Td><Badge status={plan.status} /></Td>
              <Td><span className="text-slate-500 text-xs">{plan.submittedAt ?? '—'}</span></Td>
              <Td>
                <button
                  onClick={e => { e.stopPropagation(); navigate(`/budget/plans/${plan.id}`); }}
                  className="text-xs text-blue-600 hover:underline font-medium"
                >
                  View
                </button>
              </Td>
            </Tr>
          ))}
        </Table>
      </Card>
    </div>
  );
}
