import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { formatVND } from '../../data/mock';
import { PageHeader, SearchInput, Select, FilterBar, Card, Table, Tr, Td, Badge, KpiCard, StatsRow, Tabs } from '../../components/ui';

const TABS = ['Periodic', 'Ad Hoc'];
const STATUS_TABS = ['All', 'Submitted', 'Changes Requested', 'Approved', 'Rejected'];

export default function ReviewBudgetPlans() {
  const { state } = useApp();
  const navigate = useNavigate();
  const [planTypeTab, setPlanTypeTab] = useState('Periodic');
  const [statusTab, setStatusTab] = useState('All');
  const [search, setSearch] = useState('');
  const [clubFilter, setClubFilter] = useState('');

  const plans = state.budgetPlans.filter(p => {
    const matchType = planTypeTab === 'Periodic' ? p.type === 'Annual' : p.type === 'Ad Hoc';
    const matchStatus = statusTab === 'All' || p.status === statusTab;
    const matchSearch = p.title.toLowerCase().includes(search.toLowerCase()) || p.club.toLowerCase().includes(search.toLowerCase());
    const matchClub = !clubFilter || p.club === clubFilter;
    return matchType && matchStatus && matchSearch && matchClub;
  });

  const clubs = [...new Set(state.budgetPlans.map(p => p.club))];

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Review' }, { label: 'Budget Plans' }]}
        title="Budget Approval Queue"
        subtitle="Review and approve submitted budget plans"
      />
      <StatsRow>
        <KpiCard label="Awaiting Review" value={state.budgetPlans.filter(p => p.status === 'Submitted').length} highlight="warning" />
        <KpiCard label="Changes Requested" value={state.budgetPlans.filter(p => p.status === 'Changes Requested').length} />
        <KpiCard label="Approved" value={state.budgetPlans.filter(p => p.status === 'Approved').length} highlight="success" />
        <KpiCard label="Rejected" value={state.budgetPlans.filter(p => p.status === 'Rejected').length} />
      </StatsRow>
      <Card className="overflow-hidden">
        <div className="border-b border-gray-200 px-4 pt-2">
          <Tabs tabs={TABS} active={planTypeTab} onChange={setPlanTypeTab} />
        </div>
        <div className="border-b border-gray-100 px-4 pt-1">
          <Tabs tabs={STATUS_TABS} active={statusTab} onChange={setStatusTab} />
        </div>
        <div className="p-4 border-b border-gray-100">
          <FilterBar>
            <SearchInput value={search} onChange={setSearch} placeholder="Search plans..." />
            <Select options={clubs.map(c => ({ value: c, label: c }))} placeholder="All clubs" value={clubFilter} onChange={e => setClubFilter(e.target.value)} />
          </FilterBar>
        </div>
        <Table headers={['Budget Plan', 'Club', 'Submitted By', 'Submitted At', 'Plan Total', 'Status', 'Action']}>
          {plans.map(plan => (
            <Tr key={plan.id}>
              <Td><span className="font-medium text-slate-800">{plan.title}</span></Td>
              <Td>{plan.club}</Td>
              <Td>{plan.submittedBy ?? '—'}</Td>
              <Td><span className="text-xs text-slate-500">{plan.submittedAt ?? '—'}</span></Td>
              <Td><span className="font-medium">{formatVND(plan.total)}</span></Td>
              <Td><Badge status={plan.status} /></Td>
              <Td>
                <button onClick={() => navigate(`/review/budget-plans/${plan.id}`)} className="text-xs text-blue-600 hover:underline font-medium">View Details</button>
              </Td>
            </Tr>
          ))}
        </Table>
      </Card>
    </div>
  );
}
