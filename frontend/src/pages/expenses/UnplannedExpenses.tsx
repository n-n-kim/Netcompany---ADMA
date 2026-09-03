import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '@/context/AppContext';
import { formatVND, BUDGET_CATEGORIES, type Invoice, type InvoiceItem } from '@/data/mock';
import {
  PageHeader, StatsRow, KpiCard, Card, Table, Tr, Td, Badge, Button,
  SearchInput, Select, FilterBar, Tabs, EmptyState, Alert,
} from '@/components/ui';

interface FlatRow {
  invoice: Invoice;
  item: InvoiceItem;
}

export default function UnplannedExpenses() {
  const { state } = useApp();
  const navigate = useNavigate();

  const [tab, setTab] = useState('Pending Review');
  const [search, setSearch] = useState('');
  const [clubFilter, setClubFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  const allInvoices = state.invoices;

  // Flatten: one row per unplanned item per invoice
  const allUnplannedRows: FlatRow[] = useMemo(() => {
    const rows: FlatRow[] = [];
    for (const inv of allInvoices) {
      if (inv.status === 'Draft') continue;
      for (const item of inv.items) {
        if (item.budgetPlanItem === null) {
          rows.push({ invoice: inv, item });
        }
      }
    }
    return rows;
  }, [allInvoices]);

  // KPI calculations
  const pendingUnplannedAmount = allUnplannedRows
    .filter(r => r.invoice.status === 'Pending Review')
    .reduce((s, r) => s + r.item.actualAmount, 0);

  const approvedUnplannedAmount = allUnplannedRows
    .filter(r => r.invoice.status === 'Approved')
    .reduce((s, r) => s + r.item.actualAmount, 0);

  const clubsAffected = new Set(
    allUnplannedRows
      .filter(r => r.invoice.status === 'Approved')
      .map(r => r.invoice.club)
  ).size;

  const totalUnplannedItems = allUnplannedRows.length;

  // Tab filter
  const tabRows = useMemo(() => {
    return allUnplannedRows.filter(r =>
      tab === 'Pending Review' ? r.invoice.status === 'Pending Review' : r.invoice.status === 'Approved'
    );
  }, [allUnplannedRows, tab]);

  // Clubs and categories for filters
  const clubs = Array.from(new Set(tabRows.map(r => r.invoice.club))).sort();
  const clubOptions = [{ value: '', label: 'All Clubs' }, ...clubs.map(c => ({ value: c, label: c }))];
  const categories = Array.from(new Set(tabRows.map(r => r.item.category))).sort();
  const categoryOptions = [{ value: '', label: 'All Categories' }, ...categories.map(c => ({ value: c, label: c }))];

  const filtered = useMemo(() => {
    return tabRows.filter(r => {
      const matchSearch = !search ||
        r.invoice.number.toLowerCase().includes(search.toLowerCase()) ||
        r.item.description.toLowerCase().includes(search.toLowerCase()) ||
        r.invoice.vendor.toLowerCase().includes(search.toLowerCase());
      const matchClub = !clubFilter || r.invoice.club === clubFilter;
      const matchCat = !categoryFilter || r.item.category === categoryFilter;
      return matchSearch && matchClub && matchCat;
    });
  }, [tabRows, search, clubFilter, categoryFilter]);

  return (
    <div className="p-6 max-w-screen-xl mx-auto">
      <PageHeader
        breadcrumbs={[
          { label: 'Expense Control Center', href: '/expenses/control-center' },
          { label: 'Unplanned Expenses' },
        ]}
        title="Unplanned Expenses"
        subtitle="Monitor approved and pending invoice items that are not linked to a Budget Plan Item."
      />

      <StatsRow>
        <KpiCard
          label="Pending Unplanned Amount"
          value={formatVND(pendingUnplannedAmount)}
          highlight="warning"
          sub="From Pending Review invoices"
        />
        <KpiCard
          label="Approved Unplanned Spending"
          value={formatVND(approvedUnplannedAmount)}
          highlight="success"
          sub="Included in Actual Spending"
        />
        <KpiCard
          label="Clubs Affected"
          value={clubsAffected}
          sub="Clubs with approved unplanned items"
        />
        <KpiCard
          label="Unplanned Items"
          value={totalUnplannedItems}
          sub="Total across all invoices"
        />
      </StatsRow>

      <div className="mb-4">
        <Alert type="info">
          Approved unplanned items are included in Actual Spending.
        </Alert>
      </div>

      <div className="mb-4">
        <Tabs
          tabs={['Pending Review', 'Approved']}
          active={tab}
          onChange={t => { setTab(t); }}
        />
      </div>

      <FilterBar>
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Invoice number or item..."
        />
        <Select
          options={clubOptions}
          value={clubFilter}
          onChange={e => setClubFilter(e.target.value)}
        />
        <Select
          options={categoryOptions}
          value={categoryFilter}
          onChange={e => setCategoryFilter(e.target.value)}
        />
      </FilterBar>

      <Card>
        {filtered.length === 0 ? (
          <EmptyState title="No unplanned expenses were found." />
        ) : (
          <Table headers={['Invoice Number', 'Club', 'Invoice Date', 'Vendor', 'Item Description', 'Category', 'Qty', 'Unit Price', 'Actual Amount', 'Status', 'Action']}>
            {filtered.map((row, idx) => {
              const isPending = row.invoice.status === 'Pending Review';
              return (
                <Tr key={`${row.invoice.id}-${row.item.id}-${idx}`}>
                  <Td>
                    <span className="font-mono text-blue-600 text-xs">{row.invoice.number}</span>
                  </Td>
                  <Td>{row.invoice.club}</Td>
                  <Td>{row.invoice.invoiceDate}</Td>
                  <Td>{row.invoice.vendor}</Td>
                  <Td className="max-w-[200px]">
                    <span className="text-slate-800">{row.item.description}</span>
                  </Td>
                  <Td>
                    <span className="text-xs text-slate-600">{row.item.category}</span>
                  </Td>
                  <Td>{row.item.actualQty} {row.item.unit}</Td>
                  <Td>{formatVND(row.item.actualUnitPrice)}</Td>
                  <Td className="font-medium">{formatVND(row.item.actualAmount)}</Td>
                  <Td><Badge status={row.invoice.status} /></Td>
                  <Td>
                    {isPending ? (
                      <Button variant="primary" size="sm" onClick={() => navigate(`/expenses/review/${row.invoice.id}`)}>
                        Review
                      </Button>
                    ) : (
                      <Button variant="secondary" size="sm" onClick={() => navigate(`/expenses/${row.invoice.id}`)}>
                        View
                      </Button>
                    )}
                  </Td>
                </Tr>
              );
            })}
          </Table>
        )}
      </Card>
    </div>
  );
}
