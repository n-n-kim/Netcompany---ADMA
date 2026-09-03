import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { formatVND } from '../../data/mock';
import { PageHeader, Button, Card, Badge, Tabs, Table, Tr, Td, Alert, KpiCard, StatsRow, TimelineEntry } from '../../components/ui';

export default function BudgetPlanDetail() {
  const { planId } = useParams();
  const { state, dispatch, toast } = useApp();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('Overview');

  const plan = state.budgetPlans.find(p => p.id === planId);
  if (!plan) return <div className="p-8 text-slate-500">Plan not found.</div>;

  const isOwner = state.role === 'club_owner' || state.role === 'contributor';
  const isChairman = state.role === 'chairman';

  const handleSubmit = () => {
    dispatch({ type: 'UPDATE_PLAN_STATUS', planId: plan.id, status: 'Submitted' });
    toast('Plan submitted for review');
  };

  const tabs = ['Overview', 'Events', 'Club Usage', 'Comments', 'History'];

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Budget Planning' }, { label: 'Budget Plans', href: '/budget/plans' }, { label: plan.title }]}
        title={plan.title}
        subtitle={`${plan.club} · ${plan.cycle} · ${plan.type}`}
        action={
          <div className="flex gap-2">
            {isOwner && plan.status === 'Draft' && (
              <>
                <Button variant="secondary" onClick={() => navigate(`/budget/plans/${plan.id}/edit`)}>Edit</Button>
                <Button variant="primary" onClick={handleSubmit}>Submit for Review</Button>
              </>
            )}
            {isOwner && plan.status === 'Changes Requested' && (
              <Button variant="primary" onClick={() => navigate(`/budget/plans/${plan.id}/edit`)}>Revise & Resubmit</Button>
            )}
            {isOwner && plan.status === 'Approved' && (
              <Button variant="secondary" onClick={() => navigate('/budget/adjustments/new')}>Create Adjustment</Button>
            )}
            {isChairman && plan.status === 'Submitted' && (
              <Button variant="primary" onClick={() => navigate(`/review/budget-plans/${plan.id}`)}>Review Plan</Button>
            )}
          </div>
        }
      />

      {/* Header info */}
      <Card className="p-5 mb-5">
        <div className="grid grid-cols-4 gap-4 text-sm">
          <div>
            <p className="text-xs text-slate-500 uppercase tracking-wide mb-1">Status</p>
            <Badge status={plan.status} />
          </div>
          <div>
            <p className="text-xs text-slate-500 uppercase tracking-wide mb-1">Created By</p>
            <p className="font-medium">{plan.createdBy}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500 uppercase tracking-wide mb-1">Submitted By</p>
            <p className="font-medium">{plan.submittedBy ?? '—'}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500 uppercase tracking-wide mb-1">Submitted At</p>
            <p className="font-medium">{plan.submittedAt ?? '—'}</p>
          </div>
        </div>
      </Card>

      {plan.status === 'Changes Requested' && (
        <Alert type="warning">
          <span className="font-medium">Changes requested.</span> Please revise and resubmit the plan.
        </Alert>
      )}

      <Card className="overflow-hidden">
        <div className="border-b border-gray-200 px-4 pt-2">
          <Tabs tabs={tabs} active={activeTab} onChange={setActiveTab} />
        </div>

        <div className="p-5">
          {activeTab === 'Overview' && (
            <div>
              <StatsRow>
                <KpiCard label="Latest Approved Amount" value={plan.approvedAmount > 0 ? formatVND(plan.approvedAmount) : '—'} highlight={plan.approvedAmount > 0 ? 'success' : undefined} />
                <KpiCard label="Plan Total" value={formatVND(plan.total)} />
                <KpiCard label="Sections" value={plan.sections.length} />
                <KpiCard label="Events" value={plan.events} />
              </StatsRow>
              {plan.sections.map(section => (
                <Card key={section.id} className="mb-4 overflow-hidden">
                  <div className="px-4 py-3 bg-gray-50 border-b border-gray-100">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-semibold text-slate-800">{section.name}</p>
                        <p className="text-xs text-slate-500">{section.description}</p>
                      </div>
                      <span className="text-xs px-2 py-0.5 bg-white border border-gray-200 rounded text-slate-500">{section.type === 'event' ? 'Event' : 'Club Usage'}</span>
                    </div>
                  </div>
                  {section.items.length > 0 ? (
                    <Table headers={['Item', 'Category', 'Unit', 'Qty', 'Unit Price', 'Amount', 'Months']}>
                      {section.items.map(item => (
                        <Tr key={item.id}>
                          <Td><span className="font-medium">{item.name}</span></Td>
                          <Td>{item.category}</Td>
                          <Td>{item.unit}</Td>
                          <Td>{item.approvedQty}</Td>
                          <Td>{item.approvedUnitPrice.toLocaleString()} VND</Td>
                          <Td><span className="font-medium">{formatVND(item.approvedAmount)}</span></Td>
                          <Td><span className="text-xs text-slate-500">{item.activeMonths.join(', ')}</span></Td>
                        </Tr>
                      ))}
                    </Table>
                  ) : (
                    <div className="px-4 py-6 text-center text-sm text-slate-400">No items in this section</div>
                  )}
                  <div className="px-4 py-2.5 border-t border-gray-100 bg-gray-50 text-right text-sm font-semibold text-slate-700">
                    Subtotal: {formatVND(section.items.reduce((s, i) => s + i.approvedAmount, 0))}
                  </div>
                </Card>
              ))}
              {plan.sections.length === 0 && (
                <div className="text-center py-12 text-slate-400">No sections added to this plan.</div>
              )}
              <div className="flex justify-end mt-4">
                <div className="text-right">
                  <p className="text-xs text-slate-500 uppercase tracking-wide">Plan Total</p>
                  <p className="text-2xl font-semibold text-slate-900">{formatVND(plan.total)}</p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'Events' && (
            <div>
              {plan.sections.filter(s => s.type === 'event').map(section => (
                <div key={section.id} className="mb-4">
                  <h3 className="text-sm font-semibold text-slate-800 mb-2">{section.name}</h3>
                  <p className="text-xs text-slate-500 mb-3">{section.description}</p>
                  <Table headers={['Item', 'Category', 'Qty', 'Unit Price', 'Amount']}>
                    {section.items.map(item => (
                      <Tr key={item.id}>
                        <Td>{item.name}</Td>
                        <Td>{item.category}</Td>
                        <Td>{item.approvedQty}</Td>
                        <Td>{item.approvedUnitPrice.toLocaleString()} VND</Td>
                        <Td><span className="font-medium">{formatVND(item.approvedAmount)}</span></Td>
                      </Tr>
                    ))}
                  </Table>
                </div>
              ))}
              {plan.sections.filter(s => s.type === 'event').length === 0 && <div className="text-center py-8 text-slate-400">No event sections</div>}
            </div>
          )}

          {activeTab === 'Club Usage' && (
            <div>
              {plan.sections.filter(s => s.type === 'club_usage').map(section => (
                <div key={section.id} className="mb-4">
                  <h3 className="text-sm font-semibold text-slate-800 mb-2">{section.name}</h3>
                  <Table headers={['Item', 'Category', 'Qty', 'Unit Price', 'Amount']}>
                    {section.items.map(item => (
                      <Tr key={item.id}>
                        <Td>{item.name}</Td>
                        <Td>{item.category}</Td>
                        <Td>{item.approvedQty}</Td>
                        <Td>{item.approvedUnitPrice.toLocaleString()} VND</Td>
                        <Td><span className="font-medium">{formatVND(item.approvedAmount)}</span></Td>
                      </Tr>
                    ))}
                  </Table>
                </div>
              ))}
              {plan.sections.filter(s => s.type === 'club_usage').length === 0 && <div className="text-center py-8 text-slate-400">No club usage sections</div>}
            </div>
          )}

          {activeTab === 'Comments' && (
            <div>
              <div className="space-y-3 mb-5">
                {[
                  { author: 'Michael Chen', time: '28 Oct 2025, 15:00', body: 'Plan looks comprehensive. Please confirm tournament participant count.' },
                  { author: 'Sarah Lee', time: '28 Oct 2025, 16:30', body: 'Confirmed 40 participants for the tournament.' },
                ].map((c, i) => (
                  <div key={i} className="flex gap-3">
                    <div className="w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center text-white text-xs font-semibold flex-shrink-0">{c.author.split(' ').map(n => n[0]).join('')}</div>
                    <div className="flex-1 bg-gray-50 rounded p-3">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-semibold text-slate-800">{c.author}</span>
                        <span className="text-xs text-slate-400">{c.time}</span>
                      </div>
                      <p className="text-sm text-slate-700">{c.body}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="border-t border-gray-100 pt-4">
                <textarea className="w-full border border-gray-300 rounded p-3 text-sm resize-none h-20 focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="Add a comment..." />
                <div className="flex justify-end mt-2">
                  <Button variant="primary" size="sm">Post Comment</Button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'History' && (
            <div>
              <Button variant="secondary" size="sm" onClick={() => navigate(`/budget/plans/${planId}/history`)} className="mb-4">View Full Revision History</Button>
              <TimelineEntry title="Plan Approved" sub="Approved by Michael Chen" time="29 Oct 2025, 10:00" />
              <TimelineEntry title="Plan Submitted" sub="Submitted by Sarah Lee" time="28 Oct 2025, 14:30" />
              <TimelineEntry title="Draft Saved" sub="Created by Sarah Lee" time="25 Oct 2025, 09:00" last />
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
