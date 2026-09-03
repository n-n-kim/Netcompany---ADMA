import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '@/context/AppContext';
import { formatVND } from '@/data/mock';
import {
  PageHeader, Card, Table, Tr, Td, Badge, Button,
  SearchInput, Select, FilterBar, Tabs, Pagination, EmptyState,
} from '@/components/ui';

function getAllocationType(items: { budgetPlanItem: string | null }[]): string {
  const hasPlanned = items.some(i => i.budgetPlanItem !== null);
  const hasUnplanned = items.some(i => i.budgetPlanItem === null);
  if (hasPlanned && hasUnplanned) return 'Mixed';
  if (hasUnplanned) return 'Unplanned';
  return 'Planned';
}

const MIXED_STYLE = 'bg-slate-50 text-slate-600 border-slate-200';

export default function FCAllInvoices() {
  const { state } = useApp();
  const navigate = useNavigate();

  const [tab, setTab] = useState('All');
  const [search, setSearch] = useState('');
  const [clubFilter, setClubFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [allocFilter, setAllocFilter] = useState('');
  const [page, setPage] = useState(1);
  const PER_PAGE = 15;

  const invoices = state.invoices.filter(i => i.status !== 'Draft');

  const clubs = Array.from(new Set(invoices.map(i => i.club))).sort();
  const clubOptions = [{ value: '', label: 'All Clubs' }, ...clubs.map(c => ({ value: c, label: c }))];
  const statusOptions = [
    { value: '', label: 'All Statuses' },
    { value: 'Pending Review', label: 'Pending Review' },
    { value: 'Approved', label: 'Approved' },
    { value: 'Rejected', label: 'Rejected' },
  ];
  const allocOptions = [
    { value: '', label: 'All' },
    { value: 'unplanned', label: 'Contains Unplanned Items' },
    { value: 'planned', label: 'Planned Only' },
  ];

  const tabFiltered = useMemo(() => {
    if (tab === 'Pending Review') return invoices.filter(i => i.status === 'Pending Review');
    if (tab === 'Approved') return invoices.filter(i => i.status === 'Approved');
    if (tab === 'Rejected') return invoices.filter(i => i.status === 'Rejected');
    if (tab === 'Contains Unplanned Items') return invoices.filter(i => i.items.some(it => it.budgetPlanItem === null));
    return invoices;
  }, [tab, invoices]);

  const filtered = useMemo(() => {
    return tabFiltered.filter(inv => {
      const matchSearch = !search ||
        inv.number.toLowerCase().includes(search.toLowerCase()) ||
        inv.vendor.toLowerCase().includes(search.toLowerCase());
      const matchClub = !clubFilter || inv.club === clubFilter;
      const matchStatus = !statusFilter || inv.status === statusFilter;
      let matchAlloc = true;
      if (allocFilter === 'unplanned') matchAlloc = inv.items.some(i => i.budgetPlanItem === null);
      if (allocFilter === 'planned') matchAlloc = inv.items.every(i => i.budgetPlanItem !== null);
      return matchSearch && matchClub && matchStatus && matchAlloc;
    });
  }, [tabFiltered, search, clubFilter, statusFilter, allocFilter]);

  const paginated = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  const pendingCount = invoices.filter(i => i.status === 'Pending Review').length;
  const approvedCount = invoices.filter(i => i.status === 'Approved').length;
  const rejectedCount = invoices.filter(i => i.status === 'Rejected').length;
  const unplannedCount = invoices.filter(i => i.items.some(it => it.budgetPlanItem === null)).length;

  const tabs = [
    `All (${invoices.length})`,
    `Pending Review (${pendingCount})`,
    `Approved (${approvedCount})`,
    `Rejected (${rejectedCount})`,
    `Contains Unplanned Items (${unplannedCount})`,
  ];

  // Map display tab name to internal filter tab
  function getInternalTab(displayTab: string): string {
    if (displayTab.startsWith('All')) return 'All';
    if (displayTab.startsWith('Pending Review')) return 'Pending Review';
    if (displayTab.startsWith('Approved')) return 'Approved';
    if (displayTab.startsWith('Rejected')) return 'Rejected';
    if (displayTab.startsWith('Contains Unplanned')) return 'Contains Unplanned Items';
    return 'All';
  }

  const activeDisplayTab = tabs.find(t => getInternalTab(t) === tab) ?? tabs[0];

  return (
    <div className="p-6 max-w-screen-xl mx-auto">
      <PageHeader
        breadcrumbs={[
          { label: 'Expense Control Center', href: '/expenses/control-center' },
          { label: 'All Invoices' },
        ]}
        title="All Expense Invoices"
      />

      <div className="mb-4">
        <Tabs
          tabs={tabs}
          active={activeDisplayTab}
          onChange={t => { setTab(getInternalTab(t)); setPage(1); }}
        />
      </div>

      <FilterBar>
        <SearchInput
          value={search}
          onChange={v => { setSearch(v); setPage(1); }}
          placeholder="Invoice number or vendor..."
        />
        <Select
          options={clubOptions}
          value={clubFilter}
          onChange={e => { setClubFilter(e.target.value); setPage(1); }}
        />
        <Select
          options={statusOptions}
          value={statusFilter}
          onChange={e => { setStatusFilter(e.target.value); setPage(1); }}
        />
        <Select
          options={allocOptions}
          value={allocFilter}
          onChange={e => { setAllocFilter(e.target.value); setPage(1); }}
        />
      </FilterBar>

      <Card>
        {paginated.length === 0 ? (
          <EmptyState title="No invoices found matching the current filters." />
        ) : (
          <>
            <Table headers={['Invoice Number', 'Club', 'Vendor', 'Invoice Date', 'Submitted By', 'Total Amount', 'Allocation', 'Status', 'Reviewed By', 'Reviewed At', 'Action']}>
              {paginated.map(inv => {
                const allocType = getAllocationType(inv.items);
                const isPending = inv.status === 'Pending Review';
                return (
                  <Tr key={inv.id}>
                    <Td>
                      <span className="font-mono text-blue-600 text-xs">{inv.number}</span>
                    </Td>
                    <Td>{inv.club}</Td>
                    <Td>{inv.vendor}</Td>
                    <Td>{inv.invoiceDate}</Td>
                    <Td>{inv.submittedBy}</Td>
                    <Td className="font-medium">{formatVND(inv.declaredTotal)}</Td>
                    <Td>
                      {allocType === 'Mixed' ? (
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border ${MIXED_STYLE}`}>Mixed</span>
                      ) : (
                        <Badge status={allocType as 'Planned' | 'Unplanned'} />
                      )}
                    </Td>
                    <Td><Badge status={inv.status} /></Td>
                    <Td className="text-slate-500">{inv.reviewedBy ?? '—'}</Td>
                    <Td className="text-slate-500 text-xs">{inv.reviewedAt ?? '—'}</Td>
                    <Td>
                      {isPending ? (
                        <Button variant="primary" size="sm" onClick={() => navigate(`/expenses/review/${inv.id}`)}>
                          Review
                        </Button>
                      ) : (
                        <Button variant="secondary" size="sm" onClick={() => navigate(`/expenses/${inv.id}`)}>
                          View
                        </Button>
                      )}
                    </Td>
                  </Tr>
                );
              })}
            </Table>
            <div className="px-4 py-2 border-t border-gray-100 text-xs text-slate-500">
              {filtered.length} result{filtered.length !== 1 ? 's' : ''}
            </div>
            <Pagination page={page} total={filtered.length} perPage={PER_PAGE} onChange={setPage} />
          </>
        )}
      </Card>
    </div>
  );
}
