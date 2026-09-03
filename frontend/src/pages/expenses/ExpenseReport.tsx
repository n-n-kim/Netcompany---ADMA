import { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { formatVND, CLUB_SPENDING, BUDGET_CATEGORIES } from '../../data/mock';
import { PageHeader, Button, Card, Table, Tr, Td, Badge, StatsRow, KpiCard, Select, Input } from '../../components/ui';

export default function ExpenseReport() {
  const { state } = useApp();
  const [clubFilter, setClubFilter] = useState('');

  const clubs = CLUB_SPENDING;
  const filteredClubs = clubFilter ? clubs.filter(c => c.club === clubFilter) : clubs;

  const totalApproved = filteredClubs.reduce((s, c) => s + c.approvedBudget, 0);
  const totalActual = filteredClubs.reduce((s, c) => s + c.actualSpending, 0);
  const totalPending = filteredClubs.reduce((s, c) => s + c.pendingAmount, 0);
  const totalUnplanned = filteredClubs.reduce((s, c) => s + c.unplannedActual, 0);
  const maxValue = Math.max(...filteredClubs.map(c => Math.max(c.approvedBudget, c.actualSpending)), 1);

  const approvedInvoices = state.invoices.filter(i => i.status === 'Approved');
  const invoiceList = approvedInvoices.filter(i => !clubFilter || i.club === clubFilter);

  const categorySpend: Record<string, number> = {};
  for (const inv of approvedInvoices) {
    for (const item of inv.items) {
      const cat = item.category || 'Uncategorized';
      categorySpend[cat] = (categorySpend[cat] ?? 0) + item.actualAmount;
    }
  }

  const unplannedItems = invoiceList.flatMap(inv =>
    inv.items.filter(it => !it.budgetPlanItem).map(item => ({ inv, item }))
  );

  const clubOptions = [
    { value: '', label: 'All Clubs' },
    ...clubs.map(c => ({ value: c.club, label: c.club })),
  ];

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Expense Reports' }]}
        title="Expense Report"
        subtitle="FY 2026 · All Clubs"
        action={
          <div className="flex gap-2">
            <Button size="sm" variant="ghost">Export PDF</Button>
            <Button size="sm" variant="ghost">Export CSV</Button>
            <Button size="sm" variant="ghost">Print</Button>
          </div>
        }
      />

      {/* Filters */}
      <Card className="p-4 mb-4">
        <div className="flex gap-3 items-end flex-wrap">
          <div>
            <p className="text-xs text-slate-500 uppercase tracking-wide mb-1">Planning Cycle</p>
            <div className="h-10 px-3 flex items-center border border-gray-200 rounded text-sm text-slate-600 bg-gray-50">FY 2026</div>
          </div>
          <div className="flex flex-col gap-1">
            <p className="text-xs text-slate-500 uppercase tracking-wide">Date From</p>
            <input type="date" className="h-10 px-3 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
          <div className="flex flex-col gap-1">
            <p className="text-xs text-slate-500 uppercase tracking-wide">Date To</p>
            <input type="date" className="h-10 px-3 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
          <Select options={clubOptions} value={clubFilter} onChange={e => setClubFilter(e.target.value)} />
          <Button variant="primary">Apply</Button>
          <Button variant="ghost" onClick={() => setClubFilter('')}>Clear</Button>
        </div>
      </Card>

      {/* Summary KPIs */}
      <StatsRow>
        <KpiCard label="Approved Amount" value={formatVND(totalApproved)} />
        <KpiCard label="Actual Spending" value={formatVND(totalActual)} highlight={totalActual > totalApproved ? 'danger' : 'success'} />
        <KpiCard label="Pending Review" value={formatVND(totalPending)} highlight="warning" sub="Excluded from Actual Spending" />
        <KpiCard label="Unplanned Spending" value={formatVND(totalUnplanned)} sub="Included in Actual Spending" />
      </StatsRow>

      {/* Section 1: Spending by Club */}
      <Card className="overflow-hidden mb-4">
        <div className="px-5 py-3.5 border-b border-gray-100 bg-gray-50">
          <p className="text-sm font-semibold text-slate-800">1. Spending by Club</p>
        </div>
        <div className="p-5 space-y-3">
          {filteredClubs.map(c => (
            <div key={c.club} className="grid grid-cols-4 gap-4 items-center text-sm">
              <p className="font-medium text-slate-700 truncate">{c.club}</p>
              <div className="col-span-2 space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs w-20 text-slate-500 text-right shrink-0">Approved</span>
                  <div className="flex-1 bg-gray-100 rounded-full h-2">
                    <div className="h-2 bg-blue-400 rounded-full" style={{ width: `${(c.approvedBudget / maxValue) * 100}%` }} />
                  </div>
                  <span className="text-xs text-slate-600 w-28 text-right shrink-0">{formatVND(c.approvedBudget)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs w-20 text-slate-500 text-right shrink-0">Actual</span>
                  <div className="flex-1 bg-gray-100 rounded-full h-2">
                    <div className={`h-2 rounded-full ${c.actualSpending > c.approvedBudget ? 'bg-red-400' : 'bg-emerald-400'}`} style={{ width: `${(c.actualSpending / maxValue) * 100}%` }} />
                  </div>
                  <span className={`text-xs w-28 text-right shrink-0 font-medium ${c.actualSpending > c.approvedBudget ? 'text-red-600' : 'text-slate-700'}`}>{formatVND(c.actualSpending)}</span>
                </div>
              </div>
              <div className="text-right">
                <Badge status={c.actualSpending > c.approvedBudget ? 'Exceeds Budget' : 'Within Budget'} />
              </div>
            </div>
          ))}
        </div>
        <Table headers={['Club', 'Approved Amount', 'Actual Spending', 'Unplanned', 'Approved Invoices', 'Status']}>
          {filteredClubs.map(c => (
            <Tr key={c.club}>
              <Td><span className="font-medium text-slate-800">{c.club}</span></Td>
              <Td>{formatVND(c.approvedBudget)}</Td>
              <Td><span className={c.actualSpending > c.approvedBudget ? 'text-red-600 font-semibold' : ''}>{formatVND(c.actualSpending)}</span></Td>
              <Td>{formatVND(c.unplannedActual)}</Td>
              <Td>{c.approvedInvoices}</Td>
              <Td><Badge status={c.actualSpending > c.approvedBudget ? 'Exceeds Budget' : 'Within Budget'} /></Td>
            </Tr>
          ))}
        </Table>
      </Card>

      {/* Section 2: Spending by Category */}
      <Card className="overflow-hidden mb-4">
        <div className="px-5 py-3.5 border-b border-gray-100 bg-gray-50">
          <p className="text-sm font-semibold text-slate-800">2. Spending by Budget Category</p>
        </div>
        <Table headers={['Category', 'Total Actual Spending', 'Invoice Items', 'Unplanned Items']}>
          {Object.entries(categorySpend).map(([cat, amount]) => {
            const items = approvedInvoices.flatMap(i => i.items).filter(it => it.category === cat);
            const unplanned = items.filter(it => !it.budgetPlanItem).length;
            return (
              <Tr key={cat}>
                <Td><span className="font-medium text-slate-800">{cat || 'Uncategorized'}</span></Td>
                <Td><span className="font-medium">{formatVND(amount)}</span></Td>
                <Td>{items.length}</Td>
                <Td>{unplanned > 0 ? <span className="text-amber-700 font-medium">{unplanned}</span> : <span className="text-slate-400">0</span>}</Td>
              </Tr>
            );
          })}
          {Object.keys(categorySpend).length === 0 && (
            <Tr>
              <Td colSpan={4}><span className="text-slate-400">No approved spending data.</span></Td>
            </Tr>
          )}
        </Table>
      </Card>

      {/* Section 3: Unplanned Spending */}
      <Card className="overflow-hidden mb-4">
        <div className="px-5 py-3.5 border-b border-gray-100 bg-gray-50">
          <p className="text-sm font-semibold text-slate-800">3. Unplanned Spending</p>
        </div>
        <Table headers={['Club', 'Invoice Number', 'Item', 'Category', 'Actual Amount', 'Status']}>
          {unplannedItems.map(({ inv, item }) => (
            <Tr key={`${inv.id}-${item.id}`}>
              <Td>{inv.club}</Td>
              <Td><span className="font-mono text-xs text-blue-700">{inv.number}</span></Td>
              <Td>{item.description}</Td>
              <Td>{item.category}</Td>
              <Td><span className="font-medium text-amber-700">{formatVND(item.actualAmount)}</span></Td>
              <Td><Badge status={inv.status} /></Td>
            </Tr>
          ))}
          {unplannedItems.length === 0 && (
            <Tr>
              <Td colSpan={6}><span className="text-slate-400">No unplanned spending found.</span></Td>
            </Tr>
          )}
        </Table>
      </Card>

      {/* Section 4: Approved Invoice List */}
      <Card className="overflow-hidden">
        <div className="px-5 py-3.5 border-b border-gray-100 bg-gray-50">
          <p className="text-sm font-semibold text-slate-800">4. Approved Invoice List</p>
        </div>
        <Table headers={['Invoice Number', 'Club', 'Vendor', 'Invoice Date', 'Total Amount', 'Reviewed By', 'Approved At']}>
          {invoiceList.map(inv => (
            <Tr key={inv.id}>
              <Td><span className="font-mono text-xs text-blue-700">{inv.number}</span></Td>
              <Td>{inv.club}</Td>
              <Td>{inv.vendor}</Td>
              <Td>{inv.invoiceDate}</Td>
              <Td><span className="font-medium">{formatVND(inv.declaredTotal)}</span></Td>
              <Td>{inv.reviewedBy ?? '—'}</Td>
              <Td><span className="text-xs text-slate-500">{inv.reviewedAt ?? '—'}</span></Td>
            </Tr>
          ))}
          {invoiceList.length === 0 && (
            <Tr>
              <Td colSpan={7}><span className="text-slate-400">No approved invoices found.</span></Td>
            </Tr>
          )}
        </Table>
      </Card>
    </div>
  );
}
