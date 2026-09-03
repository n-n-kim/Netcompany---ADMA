import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { formatVND, CLUB_SPENDING, CLUBS } from '../../data/mock';
import { PageHeader, Card, Table, Tr, Td, Badge, KpiCard, StatsRow, Button, Select } from '../../components/ui';

export default function ExpenseOverview() {
  const navigate = useNavigate();
  const [view, setView] = useState<'cards' | 'table'>('cards');

  const totalApproved = CLUB_SPENDING.reduce((s, c) => s + c.approvedBudget, 0);
  const totalActual = CLUB_SPENDING.reduce((s, c) => s + c.actualSpending, 0);
  const totalPending = CLUB_SPENDING.reduce((s, c) => s + c.pendingAmount, 0);
  const totalPendingInvoices = CLUB_SPENDING.reduce((s, c) => s + c.pendingInvoices, 0);
  const totalUnplanned = CLUB_SPENDING.reduce((s, c) => s + c.unplannedActual, 0);
  const anyExceeds = CLUB_SPENDING.some(c => c.actualSpending > c.approvedBudget);

  const getClubId = (clubName: string) => {
    const found = CLUBS.find(c => c.name === clubName);
    return found?.id ?? '';
  };

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Expense Tracking"
        subtitle="Monitor approved budgets and official spending across all clubs."
      />

      {/* Filter row */}
      <Card className="p-4">
        <div className="flex flex-wrap gap-3 items-end">
          <Select
            label="Planning Cycle"
            options={[{ label: 'FY 2026', value: 'fy2026' }]}
            value="fy2026"
            onChange={() => {}}
            className="w-40"
          />
          <Select
            label="Club"
            options={[{ label: 'All Clubs', value: '' }, ...CLUBS.map(c => ({ label: c.name, value: c.id }))]}
            value=""
            onChange={() => {}}
            className="w-48"
          />
          <div className="flex-1" />
          <Button variant="ghost" size="sm">Clear</Button>
        </div>
      </Card>

      {/* KPI Row */}
      <StatsRow>
        <KpiCard label="Clubs" value={CLUB_SPENDING.length} />
        <KpiCard label="Approved Amount" value={formatVND(totalApproved)} />
        <KpiCard
          label="Actual Spending"
          value={formatVND(totalActual)}
          highlight={anyExceeds ? 'danger' : 'success'}
        />
        <KpiCard
          label="Pending Review"
          value={totalPendingInvoices}
          sub={formatVND(totalPending)}
        />
        <KpiCard
          label="Unplanned Spending"
          value={formatVND(totalUnplanned)}
          sub="Already included in Actual Spending"
        />
      </StatsRow>

      {/* View toggle + section */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-slate-700">Clubs</h2>
          <div className="flex gap-1 border border-slate-200 rounded-md overflow-hidden">
            <button
              onClick={() => setView('cards')}
              className={`px-3 py-1.5 text-xs font-medium transition-colors ${view === 'cards' ? 'bg-slate-800 text-white' : 'bg-white text-slate-600 hover:bg-slate-50'}`}
            >
              Cards
            </button>
            <button
              onClick={() => setView('table')}
              className={`px-3 py-1.5 text-xs font-medium transition-colors ${view === 'table' ? 'bg-slate-800 text-white' : 'bg-white text-slate-600 hover:bg-slate-50'}`}
            >
              Table
            </button>
          </div>
        </div>

        {view === 'cards' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {CLUB_SPENDING.map(s => {
              const exceeds = s.actualSpending > s.approvedBudget;
              const clubId = s.clubId;
              return (
                <Card key={s.clubId} className="p-4 relative">
                  <div className="flex items-start justify-between mb-3">
                    <h3 className="font-semibold text-slate-800 text-sm">{s.club}</h3>
                    {exceeds && <Badge status="Exceeds Budget" />}
                  </div>
                  <div className="grid grid-cols-2 gap-3 mb-3">
                    <div>
                      <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide">Approved Amount</p>
                      <p className="text-sm font-semibold text-slate-700 mt-0.5">{formatVND(s.approvedBudget)}</p>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide">Actual Spending</p>
                      <p className={`text-sm font-semibold mt-0.5 ${exceeds ? 'text-red-600' : 'text-slate-700'}`}>{formatVND(s.actualSpending)}</p>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide">Pending Review</p>
                      <p className="text-sm text-slate-600 mt-0.5">{formatVND(s.pendingAmount)}</p>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide">Unplanned Spending</p>
                      <p className="text-sm text-slate-600 mt-0.5">{formatVND(s.unplannedActual)}</p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                    <span className="text-xs text-slate-500">{s.approvedInvoices} approved invoice{s.approvedInvoices !== 1 ? 's' : ''}</span>
                    <Button size="sm" variant="ghost" onClick={() => navigate(`/expenses/clubs/${clubId}`)}>View Details</Button>
                  </div>
                </Card>
              );
            })}
          </div>
        ) : (
          <Card>
            <Table headers={['Club', 'Approved Amount', 'Actual Spending', 'Pending Review', 'Unplanned Spending', 'Approved Invoices', 'Pending Invoices', 'Status', 'Action']}>
              {CLUB_SPENDING.map(s => {
                const exceeds = s.actualSpending > s.approvedBudget;
                return (
                  <Tr key={s.clubId}>
                    <Td><span className="font-medium text-slate-800">{s.club}</span></Td>
                    <Td>{formatVND(s.approvedBudget)}</Td>
                    <Td><span className={exceeds ? 'text-red-600 font-medium' : ''}>{formatVND(s.actualSpending)}</span></Td>
                    <Td>{formatVND(s.pendingAmount)}</Td>
                    <Td>{formatVND(s.unplannedActual)}</Td>
                    <Td>{s.approvedInvoices}</Td>
                    <Td>{s.pendingInvoices}</Td>
                    <Td><Badge status={exceeds ? 'Exceeds Budget' : 'Within Budget'} /></Td>
                    <Td>
                      <Button size="sm" variant="ghost" onClick={() => navigate(`/expenses/clubs/${s.clubId}`)}>View Details</Button>
                    </Td>
                  </Tr>
                );
              })}
            </Table>
          </Card>
        )}
      </div>
    </div>
  );
}
