import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { formatVND } from '../../data/mock';
import { PageHeader, Button, SearchInput, FilterBar, Card, Table, Tr, Td, Badge, KpiCard, StatsRow, Tabs } from '../../components/ui';

const TABS = ['All', 'Draft', 'Submitted', 'Approved', 'Rejected'];

export default function Adjustments() {
  const { state } = useApp();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState('All');
  const canCreate = state.role === 'club_owner' || state.role === 'contributor';

  const requests = state.adjustments.filter(r => {
    const matchSearch = r.code.toLowerCase().includes(search.toLowerCase()) || r.club.toLowerCase().includes(search.toLowerCase());
    const matchTab = activeTab === 'All' || r.status === activeTab;
    return matchSearch && matchTab;
  });

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Budget Planning' }, { label: 'Adjustments' }]}
        title="Budget Adjustments"
        subtitle="Adjustment requests for approved budget plans"
        action={canCreate ? <Button variant="primary" onClick={() => navigate('/budget/adjustments/new')}>+ New Adjustment</Button> : undefined}
      />
      <StatsRow>
        {(['Draft', 'Submitted', 'Approved', 'Rejected'] as const).map(s => (
          <KpiCard key={s} label={s} value={state.adjustments.filter(r => r.status === s).length} />
        ))}
      </StatsRow>
      <Card className="overflow-hidden">
        <div className="border-b border-gray-200 px-4 pt-2">
          <Tabs tabs={TABS} active={activeTab} onChange={setActiveTab} />
        </div>
        <div className="p-4 border-b border-gray-100">
          <FilterBar>
            <SearchInput value={search} onChange={setSearch} placeholder="Search by code or club..." />
          </FilterBar>
        </div>
        <Table headers={['Request Code', 'Club', 'Budget Plan', 'Request Type', 'Requested By', 'Submitted At', 'Status', 'Action']}>
          {requests.map(req => (
            <Tr key={req.id} onClick={() => navigate(`/budget/adjustments/${req.id}`)}>
              <Td><span className="font-mono text-xs font-semibold text-blue-700">{req.code}</span></Td>
              <Td>{req.club}</Td>
              <Td><span className="text-xs text-slate-500">{req.planTitle}</span></Td>
              <Td>{req.requestType}</Td>
              <Td>{req.requestedBy}</Td>
              <Td><span className="text-xs text-slate-500">{req.submittedAt ?? '—'}</span></Td>
              <Td><Badge status={req.status} /></Td>
              <Td><button className="text-xs text-blue-600 hover:underline">View</button></Td>
            </Tr>
          ))}
        </Table>
      </Card>
    </div>
  );
}
