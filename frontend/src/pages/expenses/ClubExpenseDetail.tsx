import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { formatVND, CLUB_SPENDING, CLUBS } from '../../data/mock';
import { PageHeader, Card, Badge, Table, Tr, Td, KpiCard, StatsRow, Button, Tabs, Alert, EmptyState } from '../../components/ui';

const TABS = ['Budget Item Spending', 'Approved Invoices', 'Pending Invoices', 'Unplanned Spending', 'Expense History'];

export default function ClubExpenseDetail() {
  const { clubId } = useParams<{ clubId: string }>();
  const navigate = useNavigate();
  const { state } = useApp();
  const [activeTab, setActiveTab] = useState(TABS[0]);

  const club = CLUBS.find(c => c.id === clubId);
  const spending = CLUB_SPENDING.find(s => s.clubId === clubId);

  if (!club || !spending) {
    return (
      <div className="p-6">
        <p className="text-slate-500">Club not found.</p>
      </div>
    );
  }

  const approvedPlan = state.budgetPlans.find(
    bp => bp.club === club.name && bp.status === 'Approved'
  );

  const clubInvoices = state.invoices.filter(inv => inv.clubId === clubId);
  const approvedInvoices = clubInvoices.filter(inv => inv.status === 'Approved');
  const pendingInvoices = clubInvoices.filter(inv => inv.status === 'Pending Review');

  const exceedsActual = spending.actualSpending > spending.approvedBudget;

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: 'Expense Overview', href: '/expenses/overview' },
          { label: club.name },
        ]}
        title={`${club.name} Expense Detail`}
        subtitle={`FY 2026 · ${spending.approvedBudget > 0 && approvedPlan ? approvedPlan.title : 'No approved plan'}`}
      />

      {/* Summary */}
      <StatsRow>
        <KpiCard label="Approved Amount" value={formatVND(spending.approvedBudget)} />
        <KpiCard
          label="Actual Spending"
          value={formatVND(spending.actualSpending)}
          highlight={exceedsActual ? 'danger' : undefined}
        />
        <KpiCard label="Pending Review" value={formatVND(spending.pendingAmount)} />
        <KpiCard label="Unplanned Spending" value={formatVND(spending.unplannedActual)} />
      </StatsRow>

      {/* Tabs */}
      <Tabs tabs={TABS} active={activeTab} onChange={setActiveTab} />

      {/* Tab 1: Budget Item Spending */}
      {activeTab === 'Budget Item Spending' && (
        <Card>
          {!approvedPlan ? (
            <div className="p-4">
              <EmptyState title="No approved budget plan items found." />
            </div>
          ) : (
            <Table headers={['Budget Plan Item', 'Category', 'Approved Qty', 'Approved Unit Price', 'Approved Amount', 'Actual Qty', 'Actual Unit Price', 'Actual Spending', 'Status', 'Action']}>
              {approvedPlan.sections.flatMap(section =>
                section.items.map(item => {
                  // Sum actuals from approved invoices
                  let actualQty = 0;
                  let actualAmount = 0;
                  let actualUnitPrice = 0;
                  let matchCount = 0;
                  approvedInvoices.forEach(inv => {
                    inv.items.forEach(ii => {
                      if (ii.budgetPlanItemId === item.id) {
                        actualQty += ii.actualQty;
                        actualAmount += ii.actualAmount;
                        actualUnitPrice += ii.actualUnitPrice;
                        matchCount++;
                      }
                    });
                  });
                  const avgUnitPrice = matchCount > 0 ? actualUnitPrice / matchCount : 0;
                  const exceeds = actualAmount > item.approvedAmount;
                  return (
                    <Tr key={item.id}>
                      <Td><span className="font-medium text-slate-800">{item.name}</span></Td>
                      <Td>{item.category}</Td>
                      <Td>{item.approvedQty}</Td>
                      <Td>{formatVND(item.approvedUnitPrice)}</Td>
                      <Td>{formatVND(item.approvedAmount)}</Td>
                      <Td>{actualQty || '—'}</Td>
                      <Td>{avgUnitPrice > 0 ? formatVND(avgUnitPrice) : '—'}</Td>
                      <Td><span className={exceeds ? 'text-red-600 font-medium' : ''}>{actualAmount > 0 ? formatVND(actualAmount) : '—'}</span></Td>
                      <Td><Badge status={exceeds ? 'Exceeds Budget' : 'Within Budget'} /></Td>
                      <Td>
                        <Button size="sm" variant="ghost">View Invoices</Button>
                      </Td>
                    </Tr>
                  );
                })
              )}
            </Table>
          )}
        </Card>
      )}

      {/* Tab 2: Approved Invoices */}
      {activeTab === 'Approved Invoices' && (
        <Card>
          {approvedInvoices.length === 0 ? (
            <div className="p-4"><EmptyState title="No approved invoices." /></div>
          ) : (
            <Table headers={['Invoice Number', 'Invoice Date', 'Vendor', 'Items', 'Actual Spending', 'Reviewed By', 'Approved At', 'Action']}>
              {approvedInvoices.map(inv => (
                <Tr key={inv.id}>
                  <Td><span className="font-medium text-slate-800">{inv.number}</span></Td>
                  <Td>{inv.invoiceDate}</Td>
                  <Td>{inv.vendor}</Td>
                  <Td>{inv.items.length}</Td>
                  <Td>{formatVND(inv.declaredTotal)}</Td>
                  <Td>{inv.reviewedBy ?? '—'}</Td>
                  <Td>{inv.reviewedAt ?? '—'}</Td>
                  <Td>
                    <Button size="sm" variant="ghost" onClick={() => navigate(`/expenses/${inv.id}`)}>View</Button>
                  </Td>
                </Tr>
              ))}
            </Table>
          )}
        </Card>
      )}

      {/* Tab 3: Pending Invoices */}
      {activeTab === 'Pending Invoices' && (
        <div className="space-y-4">
          <Alert type="warning">
            Pending invoice amounts are provisional and not yet included in Actual Spending.
          </Alert>
          <Card>
            {pendingInvoices.length === 0 ? (
              <div className="p-4"><EmptyState title="No pending invoices." /></div>
            ) : (
              <Table headers={['Invoice Number', 'Vendor', 'Submitted By', 'Submitted At', 'Total Amount', 'Action']}>
                {pendingInvoices.map(inv => (
                  <Tr key={inv.id}>
                    <Td><span className="font-medium text-slate-800">{inv.number}</span></Td>
                    <Td>{inv.vendor}</Td>
                    <Td>{inv.submittedBy}</Td>
                    <Td>{inv.submittedAt}</Td>
                    <Td>{formatVND(inv.declaredTotal)}</Td>
                    <Td>
                      <Button size="sm" variant="ghost" onClick={() => navigate(`/expenses/${inv.id}`)}>View</Button>
                    </Td>
                  </Tr>
                ))}
              </Table>
            )}
          </Card>
        </div>
      )}

      {/* Tab 4: Unplanned Spending */}
      {activeTab === 'Unplanned Spending' && (
        <div className="space-y-4">
          <Alert type="info">
            Unplanned Spending is included in the club&apos;s total Actual Spending.
          </Alert>
          <Card>
            {(() => {
              const rows: { inv: typeof approvedInvoices[0]; item: typeof approvedInvoices[0]['items'][0] }[] = [];
              approvedInvoices.forEach(inv => {
                inv.items.forEach(item => {
                  if (item.budgetPlanItem === null) {
                    rows.push({ inv, item });
                  }
                });
              });
              if (rows.length === 0) {
                return <div className="p-4"><EmptyState title="No unplanned spending found." /></div>;
              }
              return (
                <Table headers={['Invoice Number', 'Date', 'Vendor', 'Item', 'Category', 'Actual Spending', 'Approved By', 'Action']}>
                  {rows.map(({ inv, item }) => (
                    <Tr key={`${inv.id}-${item.id}`}>
                      <Td><span className="font-medium text-slate-800">{inv.number}</span></Td>
                      <Td>{inv.invoiceDate}</Td>
                      <Td>{inv.vendor}</Td>
                      <Td>{item.description}</Td>
                      <Td>{item.category}</Td>
                      <Td>{formatVND(item.actualAmount)}</Td>
                      <Td>{inv.reviewedBy ?? '—'}</Td>
                      <Td>
                        <Button size="sm" variant="ghost" onClick={() => navigate(`/expenses/${inv.id}`)}>View</Button>
                      </Td>
                    </Tr>
                  ))}
                </Table>
              );
            })()}
          </Card>
        </div>
      )}

      {/* Tab 5: Expense History */}
      {activeTab === 'Expense History' && (
        <Card className="p-6">
          {(() => {
            type HistoryEntry = { id: string; timestamp: string; actor: string; actorRole: string; action: string; detail: string; invoiceNumber: string };
            const entries: HistoryEntry[] = [];
            clubInvoices.forEach(inv => {
              inv.history.forEach(h => {
                entries.push({ ...h, invoiceNumber: inv.number });
              });
            });
            entries.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

            if (entries.length === 0) {
              return <EmptyState title="No expense history found." />;
            }

            return (
              <div className="space-y-0">
                {entries.map((entry, idx) => (
                  <div key={entry.id} className="flex gap-4">
                    {/* Dot + line */}
                    <div className="flex flex-col items-center">
                      <div className="w-2.5 h-2.5 rounded-full bg-slate-400 mt-1 flex-shrink-0" />
                      {idx < entries.length - 1 && (
                        <div className="w-px flex-1 bg-slate-200 my-1" />
                      )}
                    </div>
                    {/* Content */}
                    <div className="pb-5 flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-0.5">
                        <span className="text-xs text-slate-400">{entry.timestamp}</span>
                        <span className="text-xs font-medium text-slate-600">{entry.actor}</span>
                        <span className="text-[11px] text-slate-400">({entry.actorRole})</span>
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 text-slate-600">{entry.action}</span>
                        <span className="text-[11px] text-slate-400">· {entry.invoiceNumber}</span>
                      </div>
                      <p className="text-sm text-slate-600">{entry.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            );
          })()}
        </Card>
      )}
    </div>
  );
}
