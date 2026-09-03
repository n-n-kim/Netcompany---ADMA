import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { formatVND, BUDGET_PLANS } from '../../data/mock';
import {
  PageHeader, Button, SearchInput, Select, FilterBar, Card,
  Table, Tr, Td, Badge, KpiCard, StatsRow, Tabs, Pagination, EmptyState,
} from '../../components/ui';

const STATUS_TABS = ['All', 'Draft', 'Pending Review', 'Approved', 'Rejected'];
const SCOPE_TABS = ['All Club Invoices', 'My Invoices'];
const PER_PAGE = 10;

interface Props {
  defaultScope?: 'all' | 'my';
}

export default function Expenses({ defaultScope }: Props) {
  const { state, currentUser } = useApp();
  const navigate = useNavigate();
  const role = state.role;
  const isOwner = role === 'club_owner';
  const isContributor = role === 'contributor';
  const userClub = currentUser.club ?? '';

  const initialScope = defaultScope ?? (isContributor ? 'my' : 'all');
  const [scopeTab, setScopeTab] = useState(initialScope === 'my' ? 'My Invoices' : 'All Club Invoices');
  const [statusTab, setStatusTab] = useState('All');
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('all');
  const [submitterFilter, setSubmitterFilter] = useState('');
  const [page, setPage] = useState(1);

  // Base filter: club invoices
  const clubInvoices = state.invoices.filter(inv => inv.club === userClub);

  // Approved budget from budget plans
  const approvedBudget = BUDGET_PLANS
    .filter(p => p.club === userClub && p.status === 'Approved')
    .reduce((s, p) => s + p.approvedAmount, 0);

  // KPI calculations
  const approvedInvoices = clubInvoices.filter(inv => inv.status === 'Approved');
  const actualSpending = approvedInvoices.reduce((s, inv) => s + inv.declaredTotal, 0);
  const pendingInvoices = clubInvoices.filter(inv => inv.status === 'Pending Review');
  const pendingAmount = pendingInvoices.reduce((s, inv) => s + inv.declaredTotal, 0);
  const unplannedSpending = approvedInvoices.reduce((s, inv) =>
    s + inv.items.filter(it => it.budgetPlanItem === null).reduce((a, it) => a + it.actualAmount, 0), 0);

  // Unique submitters for filter
  const submitters = Array.from(new Set(clubInvoices.map(inv => inv.submittedBy).filter(Boolean)));

  // Scope filter
  const scopeFiltered = scopeTab === 'My Invoices' || isContributor
    ? clubInvoices.filter(inv => inv.submittedBy === currentUser.name)
    : clubInvoices;

  // Other filters
  const filtered = scopeFiltered.filter(inv => {
    const matchSearch = !search ||
      inv.number.toLowerCase().includes(search.toLowerCase()) ||
      inv.vendor.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusTab === 'All' || inv.status === statusTab;
    const matchSubmitter = !submitterFilter || inv.submittedBy === submitterFilter;
    return matchSearch && matchStatus && matchSubmitter;
  });

  const paginated = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  const title = isContributor ? 'My Expense Invoices' : 'Expense Tracking';
  const subtitle = isContributor
    ? `${userClub} · Your submitted invoices`
    : `${userClub} · FY 2026`;

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Expense Tracking' }]}
        title={title}
        subtitle={subtitle}
        action={
          <Button variant="primary" onClick={() => navigate('/expenses/new')}>
            + Record Expense
          </Button>
        }
      />

      <StatsRow>
        <KpiCard
          label="Approved Budget"
          value={formatVND(approvedBudget)}
          sub="From approved budget plans"
        />
        <KpiCard
          label="Actual Spending"
          value={formatVND(actualSpending)}
          highlight={actualSpending > approvedBudget ? 'danger' : 'success'}
          sub="From approved invoices only"
        />
        <KpiCard
          label="Pending Review"
          value={pendingInvoices.length}
          highlight={pendingInvoices.length > 0 ? 'warning' : undefined}
          sub={pendingInvoices.length > 0 ? formatVND(pendingAmount) + ' pending' : 'No pending invoices'}
        />
        <KpiCard
          label="Unplanned Spending"
          value={formatVND(unplannedSpending)}
          highlight={unplannedSpending > 0 ? 'warning' : undefined}
          sub="Included in Actual Spending"
        />
      </StatsRow>

      <Card className="overflow-hidden mt-5">
        <div className="px-4 pt-3 border-b border-gray-200 flex items-center justify-between gap-4">
          <h2 className="text-sm font-semibold text-slate-800 py-2">Expense Invoices</h2>
          {isOwner && (
            <div className="flex">
              {SCOPE_TABS.map(tab => (
                <button
                  key={tab}
                  onClick={() => { setScopeTab(tab); setPage(1); }}
                  className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
                    scopeTab === tab
                      ? 'border-blue-600 text-blue-600'
                      : 'border-transparent text-slate-500 hover:text-slate-700'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="px-4 pt-3 border-b border-gray-100">
          <Tabs
            tabs={STATUS_TABS}
            active={statusTab}
            onChange={t => { setStatusTab(t); setPage(1); }}
          />
        </div>

        <div className="p-4 border-b border-gray-100">
          <FilterBar>
            <SearchInput
              value={search}
              onChange={v => { setSearch(v); setPage(1); }}
              placeholder="Invoice number or vendor..."
            />
            <Select
              options={[
                { value: 'all', label: 'All Time' },
                { value: 'month', label: 'This Month' },
              ]}
              value={dateFilter}
              onChange={e => { setDateFilter(e.target.value); setPage(1); }}
              placeholder=""
            />
            <Select
              options={[{ value: '', label: 'All Submitters' }, ...submitters.map(s => ({ value: s, label: s }))]}
              value={submitterFilter}
              onChange={e => { setSubmitterFilter(e.target.value); setPage(1); }}
              placeholder=""
            />
          </FilterBar>
        </div>

        {paginated.length === 0 ? (
          <div className="p-8">
            <EmptyState
              title="No invoices found"
              description="No invoices match your current filters."
              action={
                <Button variant="primary" size="sm" onClick={() => navigate('/expenses/new')}>
                  + Record Expense
                </Button>
              }
            />
          </div>
        ) : (
          <Table
            headers={[
              'Invoice Number', 'Invoice Date', 'Vendor', 'Items',
              'Total Amount', 'Allocation', 'Submitted By', 'Status', 'Actions',
            ]}
          >
            {paginated.map(inv => {
              const hasUnplanned = inv.items.some(it => it.budgetPlanItem === null);
              const allPlanned = inv.items.length > 0 && !hasUnplanned;
              return (
                <Tr key={inv.id} onClick={() => navigate(`/expenses/${inv.id}`)}>
                  <Td>
                    <span className="font-mono text-xs font-semibold text-blue-700">
                      {inv.number}
                    </span>
                  </Td>
                  <Td>
                    <span className="text-xs text-slate-500">{inv.invoiceDate}</span>
                  </Td>
                  <Td>{inv.vendor || <span className="text-slate-400 italic">—</span>}</Td>
                  <Td>{inv.items.length}</Td>
                  <Td>
                    <span className="font-medium">{formatVND(inv.declaredTotal)}</span>
                  </Td>
                  <Td>
                    {inv.items.length === 0 ? (
                      <span className="text-slate-400 text-xs">—</span>
                    ) : hasUnplanned ? (
                      <Badge status="Unplanned" />
                    ) : allPlanned ? (
                      <Badge status="Planned" />
                    ) : (
                      <Badge status="Unplanned" />
                    )}
                  </Td>
                  <Td>
                    <span className="text-xs text-slate-600">{inv.submittedBy}</span>
                  </Td>
                  <Td>
                    <Badge status={inv.status} />
                  </Td>
                  <Td>
                    <div className="flex items-center gap-2" onClick={e => e.stopPropagation()}>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => navigate(`/expenses/${inv.id}`)}
                      >
                        View
                      </Button>
                      {inv.status === 'Draft' && (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => navigate(`/expenses/new?edit=${inv.id}`)}
                        >
                          Edit
                        </Button>
                      )}
                    </div>
                  </Td>
                </Tr>
              );
            })}
          </Table>
        )}

        {filtered.length > PER_PAGE && (
          <div className="px-4 py-3 border-t border-gray-100">
            <Pagination
              page={page}
              total={filtered.length}
              perPage={PER_PAGE}
              onChange={setPage}
            />
          </div>
        )}
      </Card>
    </div>
  );
}
