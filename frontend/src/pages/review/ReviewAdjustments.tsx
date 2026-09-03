import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { formatVND } from '../../data/mock';
import { PageHeader, SearchInput, FilterBar, Card, Table, Tr, Td, Badge, KpiCard, StatsRow } from '../../components/ui';

export default function ReviewAdjustments() {
  const { state } = useApp();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');

  const requests = state.adjustments.filter(r =>
    r.code.toLowerCase().includes(search.toLowerCase()) || r.club.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Review' }, { label: 'Adjustment Requests' }]}
        title="Adjustment Review Queue"
        subtitle="Review and approve budget adjustment requests"
      />
      <StatsRow>
        <KpiCard label="Awaiting Review" value={state.adjustments.filter(r => r.status === 'Submitted').length} highlight="warning" />
        <KpiCard label="Approved" value={state.adjustments.filter(r => r.status === 'Approved').length} highlight="success" />
        <KpiCard label="Rejected" value={state.adjustments.filter(r => r.status === 'Rejected').length} />
        <KpiCard label="Total Requests" value={state.adjustments.length} />
      </StatsRow>
      <Card className="overflow-hidden">
        <div className="p-4 border-b border-gray-100">
          <FilterBar>
            <SearchInput value={search} onChange={setSearch} placeholder="Search by code or club..." />
          </FilterBar>
        </div>
        <Table headers={['Request Code', 'Club', 'Budget Plan', 'Requested By', 'Current Approved', 'Proposed', 'Status', 'Action']}>
          {requests.map(req => (
            <Tr key={req.id}>
              <Td><span className="font-mono text-xs font-semibold text-blue-700">{req.code}</span></Td>
              <Td>{req.club}</Td>
              <Td><span className="text-xs text-slate-500">{req.planTitle}</span></Td>
              <Td>{req.requestedBy}</Td>
              <Td>{formatVND(req.items.reduce((s, i) => s + i.currentApproved, 0))}</Td>
              <Td>{formatVND(req.items.reduce((s, i) => s + i.proposed, 0))}</Td>
              <Td><Badge status={req.status} /></Td>
              <Td>
                <button onClick={() => navigate(`/review/adjustments/${req.id}`)} className="text-xs text-blue-600 hover:underline font-medium">View Details</button>
              </Td>
            </Tr>
          ))}
        </Table>
      </Card>
    </div>
  );
}
