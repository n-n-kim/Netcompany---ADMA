import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { formatVND } from '../../data/mock';
import { PageHeader, Button, Card, Badge, Table, Tr, Td, Alert, Tabs } from '../../components/ui';

const TABS = ['Invoice Details', 'Documents', 'Expense History'];

export default function ExpenseDetail() {
  const { invoiceId } = useParams();
  const { state } = useApp();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('Invoice Details');

  const inv = state.invoices.find(i => i.id === invoiceId);
  if (!inv) return <div className="p-8 text-slate-500">Invoice not found.</div>;

  const role = state.role;
  const isClubUser = role === 'club_owner' || role === 'contributor';
  const backPath = role === 'financial_controller' ? '/expenses/all-invoices' : role === 'chairman' ? '/expenses/overview' : '/expenses';

  const totalAmount = inv.items.reduce((s, i) => s + i.actualAmount, 0);
  const hasUnplanned = inv.items.some(i => !i.budgetPlanItem);

  return (
    <div>
      <PageHeader
        breadcrumbs={[
          { label: role === 'chairman' ? 'Expense Overview' : role === 'financial_controller' ? 'All Invoices' : 'Expense Tracking', href: backPath },
          { label: inv.number },
        ]}
        title={`Invoice ${inv.number}`}
        subtitle={`${inv.club} · ${inv.vendor}`}
        action={
          <div className="flex items-center gap-2">
            {inv.status === 'Draft' && isClubUser && (
              <Button variant="primary" size="sm" onClick={() => navigate(`/expenses/new?edit=${inv.id}`)}>Edit Draft</Button>
            )}
            <Badge status={inv.status} />
          </div>
        }
      />

      {/* Status banners */}
      {inv.status === 'Pending Review' && (
        <div className="mb-4"><Alert type="warning">This invoice is awaiting Financial Controller review and is not yet included in Actual Spending.</Alert></div>
      )}
      {inv.status === 'Approved' && (
        <div className="mb-4"><Alert type="success">This invoice is included in Actual Spending.</Alert></div>
      )}
      {inv.status === 'Rejected' && (
        <div className="mb-4"><Alert type="error">This invoice was rejected and is not included in Actual Spending.{inv.reviewNote ? ` Reason: ${inv.reviewNote}` : ''}</Alert></div>
      )}

      {/* Summary panel */}
      <Card className="p-5 mb-4">
        <div className="grid grid-cols-4 gap-4 text-sm">
          <div><p className="text-xs text-slate-400 uppercase tracking-wide mb-1">Invoice Number</p><p className="font-mono font-semibold text-slate-800">{inv.number}</p></div>
          <div><p className="text-xs text-slate-400 uppercase tracking-wide mb-1">Club</p><p className="font-medium text-slate-700">{inv.club}</p></div>
          <div><p className="text-xs text-slate-400 uppercase tracking-wide mb-1">Budget Plan</p><p className="text-slate-700">{inv.budgetPlan}</p></div>
          <div><p className="text-xs text-slate-400 uppercase tracking-wide mb-1">Vendor</p><p className="font-medium text-slate-700">{inv.vendor}</p></div>
          <div><p className="text-xs text-slate-400 uppercase tracking-wide mb-1">Invoice Date</p><p className="text-slate-700">{inv.invoiceDate}</p></div>
          <div><p className="text-xs text-slate-400 uppercase tracking-wide mb-1">Submitted By</p><p className="text-slate-700">{inv.submittedBy}</p></div>
          <div><p className="text-xs text-slate-400 uppercase tracking-wide mb-1">Submitted At</p><p className="text-slate-700">{inv.submittedAt || '—'}</p></div>
          <div>
            <p className="text-xs text-slate-400 uppercase tracking-wide mb-1">Total Amount</p>
            <p className="text-xl font-bold text-slate-900">{formatVND(totalAmount)}</p>
          </div>
          {inv.reviewedBy && (
            <>
              <div><p className="text-xs text-slate-400 uppercase tracking-wide mb-1">Reviewed By</p><p className="text-slate-700">{inv.reviewedBy}</p></div>
              <div><p className="text-xs text-slate-400 uppercase tracking-wide mb-1">Reviewed At</p><p className="text-slate-700">{inv.reviewedAt}</p></div>
            </>
          )}
          <div>
            <p className="text-xs text-slate-400 uppercase tracking-wide mb-1">Allocation</p>
            <Badge status={hasUnplanned ? 'Unplanned' : 'Planned'} />
          </div>
        </div>
      </Card>

      {/* Tabs */}
      <Card className="overflow-hidden">
        <div className="border-b border-gray-200 px-4 pt-2">
          <Tabs tabs={TABS} active={activeTab} onChange={setActiveTab} />
        </div>

        {activeTab === 'Invoice Details' && (
          <div>
            {inv.description && (
              <div className="px-5 py-3 border-b border-gray-100">
                <p className="text-xs text-slate-400 uppercase tracking-wide mb-1">Description</p>
                <p className="text-sm text-slate-700">{inv.description}</p>
              </div>
            )}
            <Table headers={['Item', 'Category', 'Qty', 'Unit', 'Unit Price', 'Actual Amount', 'Budget Plan Item', 'Allocation']}>
              {inv.items.map(item => (
                <Tr key={item.id}>
                  <Td><span className="font-medium text-slate-800">{item.description}</span></Td>
                  <Td>{item.category}</Td>
                  <Td>{item.actualQty}</Td>
                  <Td>{item.unit}</Td>
                  <Td>{item.actualUnitPrice.toLocaleString('en-US')} VND</Td>
                  <Td><span className="font-medium">{formatVND(item.actualAmount)}</span></Td>
                  <Td>{item.budgetPlanItem ?? <span className="text-slate-400 text-xs">—</span>}</Td>
                  <Td><Badge status={item.budgetPlanItem ? 'Planned' : 'Unplanned'} /></Td>
                </Tr>
              ))}
            </Table>
            <div className="px-5 py-3 bg-gray-50 border-t border-gray-200 flex justify-between text-sm">
              <div className="flex gap-6 text-slate-500">
                <span>{inv.items.length} items</span>
                <span>Planned: {formatVND(inv.items.filter(i => i.budgetPlanItem).reduce((s, i) => s + i.actualAmount, 0))}</span>
                <span>Unplanned: {formatVND(inv.items.filter(i => !i.budgetPlanItem).reduce((s, i) => s + i.actualAmount, 0))}</span>
              </div>
              <span className="font-bold text-slate-900">Total: {formatVND(totalAmount)}</span>
            </div>
          </div>
        )}

        {activeTab === 'Documents' && (
          <div className="p-5">
            {inv.file ? (
              <div className="border border-gray-200 rounded-lg p-4 flex items-center gap-4 max-w-sm">
                <div className="w-10 h-12 bg-red-50 border border-red-200 rounded flex items-center justify-center flex-shrink-0">
                  <svg width="16" height="20" viewBox="0 0 16 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-red-500">
                    <path d="M9 1H3a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V7M9 1l6 6M9 1v6h6" />
                    <path d="M5 12h6M5 15h4" />
                  </svg>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-800 truncate">{inv.file}</p>
                  <p className="text-xs text-slate-400">PDF · 245 KB</p>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="ghost">Preview</Button>
                  <Button size="sm" variant="secondary">Download</Button>
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-400 text-center py-8">No documents uploaded.</p>
            )}
          </div>
        )}

        {activeTab === 'Expense History' && (
          <div className="p-5">
            <div className="space-y-0">
              {inv.history.slice().reverse().map((entry, idx, arr) => (
                <div key={entry.id} className="flex gap-4">
                  <div className="flex flex-col items-center flex-shrink-0">
                    <div className="w-7 h-7 rounded-full bg-blue-100 border-2 border-blue-300 flex items-center justify-center flex-shrink-0">
                      <svg width="10" height="10" viewBox="0 0 10 10" fill="currentColor" className="text-blue-600"><circle cx="5" cy="5" r="3"/></svg>
                    </div>
                    {idx < arr.length - 1 && <div className="w-px flex-1 bg-gray-200 my-1 min-h-5" />}
                  </div>
                  <div className="pb-5">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="text-xs font-medium bg-gray-100 text-slate-600 px-2 py-0.5 rounded">{entry.action}</span>
                      <span className="text-xs text-slate-400">{entry.timestamp}</span>
                    </div>
                    <p className="text-sm text-slate-700">{entry.detail}</p>
                    <p className="text-xs text-slate-400 mt-0.5">{entry.actor} · {entry.actorRole}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
