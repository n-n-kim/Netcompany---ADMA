import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '@/context/AppContext';
import { formatVND } from '@/data/mock';
import {
  PageHeader, Card, Table, Tr, Td, Badge, Button,
  SearchInput, Select, FilterBar, Tabs, Pagination, EmptyState,
} from '@/components/ui';

function hasUnplanned(items: { budgetPlanItem: string | null }[]) {
  return items.some(i => i.budgetPlanItem === null);
}

function parseSubmittedDate(submittedAt: string): Date | null {
  if (!submittedAt) return null;
  const parts = submittedAt.split(',')[0].trim().split(' ');
  const months: Record<string, number> = {
    Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5,
    Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11,
  };
  const day = parseInt(parts[0]);
  const month = months[parts[1]] ?? 0;
  return new Date(2026, month, day);
}

const MOCK_TODAY = new Date(2026, 7, 18); // 18 Aug 2026

export default function ExpenseReviewQueue() {
  const { state } = useApp();
  const navigate = useNavigate();

  const [tab, setTab] = useState('All Pending');
  const [sort, setSort] = useState('oldest');
  const [search, setSearch] = useState('');
  const [clubFilter, setClubFilter] = useState('');
  const [page, setPage] = useState(1);
  const PER_PAGE = 10;

  const pending = state.invoices.filter(i => i.status === 'Pending Review');

  const clubs = Array.from(new Set(pending.map(i => i.club))).sort();
  const clubOptions = [{ value: '', label: 'All Clubs' }, ...clubs.map(c => ({ value: c, label: c }))];
  const sortOptions = [
    { value: 'oldest', label: 'Oldest submission' },
    { value: 'newest', label: 'Newest submission' },
    { value: 'highest', label: 'Highest amount' },
    { value: 'club', label: 'Club name' },
  ];

  const tabFiltered = useMemo(() => {
    if (tab === 'Contains Unplanned Items') return pending.filter(i => hasUnplanned(i.items));
    if (tab === 'Waiting Over 3 Days') {
      return pending.filter(i => {
        const d = parseSubmittedDate(i.submittedAt);
        if (!d) return false;
        return (MOCK_TODAY.getTime() - d.getTime()) / 86400000 > 3;
      });
    }
    return pending;
  }, [tab, pending]);

  const filtered = useMemo(() => {
    return tabFiltered.filter(inv => {
      const matchSearch = !search ||
        inv.number.toLowerCase().includes(search.toLowerCase()) ||
        inv.vendor.toLowerCase().includes(search.toLowerCase());
      const matchClub = !clubFilter || inv.club === clubFilter;
      return matchSearch && matchClub;
    });
  }, [tabFiltered, search, clubFilter]);

  const sorted = useMemo(() => {
    return [...filtered].sort((a, b) => {
      if (sort === 'newest') return b.submittedAt.localeCompare(a.submittedAt);
      if (sort === 'highest') return b.declaredTotal - a.declaredTotal;
      if (sort === 'club') return a.club.localeCompare(b.club);
      return a.submittedAt.localeCompare(b.submittedAt);
    });
  }, [filtered, sort]);

  const paginated = sorted.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  return (
    <div className="p-6 max-w-screen-xl mx-auto">
      <PageHeader
        breadcrumbs={[
          { label: 'Expense Control Center', href: '/expenses/control-center' },
          { label: 'Pending Review' },
        ]}
        title="Pending Invoice Review"
        subtitle="Review invoices submitted by clubs before they become official Actual Spending."
      />

      <div className="mb-4">
        <Tabs
          tabs={['All Pending', 'Contains Unplanned Items', 'Waiting Over 3 Days']}
          active={tab}
          onChange={t => { setTab(t); setPage(1); }}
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
          options={sortOptions}
          value={sort}
          onChange={e => setSort(e.target.value)}
        />
      </FilterBar>

      <Card>
        {paginated.length === 0 ? (
          <EmptyState title="There are no invoices awaiting review." />
        ) : (
          <>
            <Table headers={['Invoice Number', 'Club', 'Vendor', 'Invoice Date', 'Submitted By', 'Submitted At', 'Items', 'Unplanned Items', 'Total Amount', 'Status', 'Action']}>
              {paginated.map(inv => {
                const unplannedCount = inv.items.filter(i => i.budgetPlanItem === null).length;
                return (
                  <Tr key={inv.id}>
                    <Td>
                      <button
                        className="font-mono text-blue-600 text-xs hover:underline"
                        onClick={() => navigate(`/expenses/review/${inv.id}`)}
                      >
                        {inv.number}
                      </button>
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
                    <Td><Badge status={inv.status} /></Td>
                    <Td>
                      <Button variant="primary" size="sm" onClick={() => navigate(`/expenses/review/${inv.id}`)}>
                        Review Invoice
                      </Button>
                    </Td>
                  </Tr>
                );
              })}
            </Table>
            <div className="px-4 py-2 border-t border-gray-100 text-xs text-slate-500">
              {sorted.length} result{sorted.length !== 1 ? 's' : ''}
            </div>
            <Pagination page={page} total={sorted.length} perPage={PER_PAGE} onChange={setPage} />
          </>
        )}
      </Card>
    </div>
  );
}
