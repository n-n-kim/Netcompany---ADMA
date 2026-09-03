import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '@/context/AppContext';
import { formatVND } from '@/data/mock';
import {
  PageHeader, StatsRow, KpiCard, Card, Table, Tr, Td,
  Badge, Button, SearchInput, Select, FilterBar, EmptyState,
} from '@/components/ui';

function hasUnplanned(items: { budgetPlanItem: string | null }[]) {
  return items.some(i => i.budgetPlanItem === null);
}

function waitingLabel(submittedAt: string): string {
  if (!submittedAt) return '—';
  const parts = submittedAt.split(',')[0].split(' ');
  const day = parseInt(parts[0]);
  const months: Record<string, number> = {
    Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5,
    Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11,
  };
  const submitted = new Date(2026, months[parts[1]] ?? 0, day);
  const now = new Date(2026, 7, 18); // mock today = 18 Aug 2026
  const diff = Math.floor((now.getTime() - submitted.getTime()) / 86400000);
  if (diff <= 0) return 'Today';
  if (diff === 1) return '1 day';
  return `${diff} days`;
}

export default function FCControlCenter() {
  const { state } = useApp();
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [clubFilter, setClubFilter] = useState('');
  const [allocationFilter, setAllocationFilter] = useState('');

  const invoices = state.invoices;
  const pending = invoices.filter(i => i.status === 'Pending Review');
  const processed = invoices.filter(i => i.status === 'Approved' || i.status === 'Rejected');
  const approved = invoices.filter(i => i.status === 'Approved');

  const pendingAmount = pending.reduce((s, i) => s + i.declaredTotal, 0);
  const actualSpending = approved.reduce((s, i) => s + i.declaredTotal, 0);
  const unplannedPending = pending.filter(i => hasUnplanned(i.items));

  const clubs = Array.from(new Set(invoices.map(i => i.club))).sort();
  const clubOptions = [{ value: '', label: 'All Clubs' }, ...clubs.map(c => ({ value: c, label: c }))];
  const allocationOptions = [
    { value: '', label: 'All' },
    { value: 'unplanned', label: 'Contains Unplanned Items' },
  ];

  const filteredPending = pending.filter(inv => {
    const matchSearch = !search ||
      inv.number.toLowerCase().includes(search.toLowerCase()) ||
      inv.vendor.toLowerCase().includes(search.toLowerCase());
    const matchClub = !clubFilter || inv.club === clubFilter;
    const matchAlloc = !allocationFilter || (allocationFilter === 'unplanned' && hasUnplanned(inv.items));
    return matchSearch && matchClub && matchAlloc;
  });

  return (
    <div className="p-6 max-w-screen-xl mx-auto">
      <PageHeader
        breadcrumbs={[{ label: 'Expense Control Center' }]}
        title="Expense Control Center"
        subtitle="Review submitted invoices and monitor official spending across all clubs."
      />

      <StatsRow>
        <KpiCard
          label="Pending Review"
          value={pending.length}
          highlight="warning"
        />
        <KpiCard
          label="Pending Amount"
          value={formatVND(pendingAmount)}
          sub="Not included in Actual Spending"
        />
        <KpiCard
          label="Approved Today"
          value={0}
          sub="VND 0"
        />
        <KpiCard
          label="Unplanned Pending"
          value={unplannedPending.length}
          highlight="warning"
          sub="Invoices with unplanned items"
        />
        <KpiCard
          label="Actual Spending"
          value={formatVND(actualSpending)}
          highlight="success"
        />
      </StatsRow>

      {/* Pending Review Queue */}
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-3">
          <h2 className="text-base font-semibold text-slate-900">Pending Review</h2>
          <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border bg-amber-50 text-amber-700 border-amber-200">{pending.length}</span>
        </div>

        <FilterBar>
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Invoice number or vendor..."
          />
          <Select
            options={clubOptions}
            value={clubFilter}
            onChange={e => setClubFilter(e.target.value)}
          />
          <Select
            options={allocationOptions}
            value={allocationFilter}
            onChange={e => setAllocationFilter(e.target.value)}
            placeholder="Allocation"
          />
        </FilterBar>

        <Card>
          {filteredPending.length === 0 ? (
            <EmptyState title="All submitted invoices have been reviewed." />
          ) : (
            <Table headers={['Invoice Number', 'Club', 'Vendor', 'Invoice Date', 'Submitted By', 'Submitted At', 'Items', 'Unplanned', 'Total Amount', 'Waiting', 'Action']}>
              {filteredPending.map(inv => {
                const unplanned = hasUnplanned(inv.items);
                const unplannedCount = inv.items.filter(i => i.budgetPlanItem === null).length;
                return (
                  <Tr key={inv.id}>
                    <Td>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-blue-600 text-xs">{inv.number}</span>
                        {unplanned && (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-orange-50 text-orange-700 border border-orange-200">Unplanned</span>
                        )}
                      </div>
                    </Td>
                    <Td>{inv.club}</Td>
                    <Td>{inv.vendor}</Td>
                    <Td>{inv.invoiceDate}</Td>
                    <Td>{inv.submittedBy}</Td>
                    <Td className="text-slate-500 text-xs">{inv.submittedAt}</Td>
                    <Td>{inv.items.length}</Td>
                    <Td>
                      {unplannedCount > 0 ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-orange-50 text-orange-700 border border-orange-200">{unplannedCount}</span>
                      ) : (
                        <span className="text-slate-400">0</span>
                      )}
                    </Td>
                    <Td className="font-medium">{formatVND(inv.declaredTotal)}</Td>
                    <Td className="text-slate-500 text-xs">{waitingLabel(inv.submittedAt)}</Td>
                    <Td>
                      <Button variant="primary" size="sm" onClick={() => navigate(`/expenses/review/${inv.id}`)}>
                        Review Invoice
                      </Button>
                    </Td>
                  </Tr>
                );
              })}
            </Table>
          )}
        </Card>
      </div>

      {/* Recently Processed */}
      <div>
        <h2 className="text-base font-semibold text-slate-900 mb-3">Recently Processed</h2>
        <Card>
          {processed.length === 0 ? (
            <EmptyState title="No invoices have been processed yet." />
          ) : (
            <Table headers={['Invoice Number', 'Club', 'Total Amount', 'Decision', 'Reviewed By', 'Reviewed At', 'Action']}>
              {processed.map(inv => (
                <Tr key={inv.id}>
                  <Td>
                    <span className="font-mono text-blue-600 text-xs">{inv.number}</span>
                  </Td>
                  <Td>{inv.club}</Td>
                  <Td className="font-medium">{formatVND(inv.declaredTotal)}</Td>
                  <Td><Badge status={inv.status} /></Td>
                  <Td>{inv.reviewedBy ?? '—'}</Td>
                  <Td className="text-slate-500 text-xs">{inv.reviewedAt ?? '—'}</Td>
                  <Td>
                    <Button variant="secondary" size="sm" onClick={() => navigate(`/expenses/${inv.id}`)}>
                      View
                    </Button>
                  </Td>
                </Tr>
              ))}
            </Table>
          )}
        </Card>
      </div>
    </div>
  );
}
