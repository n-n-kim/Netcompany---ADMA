import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { formatVND } from '../../data/mock';
import { PageHeader, Button, Card, Badge, Table, Tr, Td, Modal, Textarea } from '../../components/ui';

export default function ReviewBudgetPlanDetail() {
  const { planId } = useParams();
  const { state, dispatch, toast } = useApp();
  const navigate = useNavigate();
  const [rejectModal, setRejectModal] = useState(false);
  const [changesModal, setChangesModal] = useState(false);
  const [approveConfirm, setApproveConfirm] = useState(false);
  const [note, setNote] = useState('');
  const [noteError, setNoteError] = useState('');
  const [comment, setComment] = useState('');

  const plan = state.budgetPlans.find(p => p.id === planId);
  if (!plan) return <div className="p-8 text-slate-500">Plan not found.</div>;

  const canReview = state.role === 'chairman' && plan.status === 'Submitted';

  const approve = () => {
    dispatch({ type: 'UPDATE_PLAN_STATUS', planId: plan.id, status: 'Approved' });
    toast('Budget plan approved');
    setApproveConfirm(false);
    navigate('/review/budget-plans');
  };

  const reject = () => {
    if (!note.trim()) { setNoteError('Reason is required when rejecting'); return; }
    dispatch({ type: 'UPDATE_PLAN_STATUS', planId: plan.id, status: 'Rejected' });
    toast('Budget plan rejected');
    setRejectModal(false);
    navigate('/review/budget-plans');
  };

  const requestChanges = () => {
    if (!note.trim()) { setNoteError('Instructions are required'); return; }
    dispatch({ type: 'UPDATE_PLAN_STATUS', planId: plan.id, status: 'Changes Requested' });
    toast('Changes requested');
    setChangesModal(false);
    navigate('/review/budget-plans');
  };

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Review' }, { label: 'Budget Plans', href: '/review/budget-plans' }, { label: plan.title }]}
        title={plan.title}
        subtitle={`${plan.club} · ${plan.cycle}`}
        action={
          canReview ? (
            <div className="flex gap-2">
              <Button variant="destructive" onClick={() => { setNote(''); setNoteError(''); setRejectModal(true); }}>Reject</Button>
              <Button variant="secondary" onClick={() => { setNote(''); setNoteError(''); setChangesModal(true); }}>Request Changes</Button>
              <Button variant="primary" onClick={() => setApproveConfirm(true)}>Approve</Button>
            </div>
          ) : undefined
        }
      />

      {/* Header info */}
      <Card className="p-5 mb-5">
        <div className="grid grid-cols-4 gap-4 text-sm">
          <div><p className="text-xs text-slate-500 uppercase mb-1">Status</p><Badge status={plan.status} /></div>
          <div><p className="text-xs text-slate-500 uppercase mb-1">Submitted By</p><p className="font-medium">{plan.submittedBy ?? '—'}</p></div>
          <div><p className="text-xs text-slate-500 uppercase mb-1">Created By</p><p className="font-medium">{plan.createdBy}</p></div>
          <div><p className="text-xs text-slate-500 uppercase mb-1">Submitted At</p><p className="font-medium">{plan.submittedAt ?? '—'}</p></div>
          <div className="col-span-2"><p className="text-xs text-slate-500 uppercase mb-1">Plan Total</p><p className="text-xl font-bold text-slate-900">{formatVND(plan.total)}</p></div>
        </div>
      </Card>

      {/* Budget Sections */}
      <div className="space-y-4 mb-5">
        {plan.sections.length > 0 ? plan.sections.map(section => (
          <Card key={section.id} className="overflow-hidden">
            <div className="px-4 py-3 bg-gray-50 border-b border-gray-100 flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-slate-800">{section.name}</p>
                <p className="text-xs text-slate-500">{section.description}</p>
              </div>
              <span className="text-xs px-2 py-0.5 bg-white border border-gray-200 rounded">{section.type === 'event' ? 'Event' : 'Club Usage'}</span>
            </div>
            {section.items.length > 0 ? (
              <Table headers={['Item', 'Category', 'Unit', 'Qty', 'Unit Price', 'Approved Amount', 'Months']}>
                {section.items.map(item => (
                  <Tr key={item.id}>
                    <Td><span className="font-medium">{item.name}</span></Td>
                    <Td>{item.category}</Td>
                    <Td>{item.unit}</Td>
                    <Td>{item.approvedQty}</Td>
                    <Td>{item.approvedUnitPrice.toLocaleString()} VND</Td>
                    <Td><span className="font-semibold">{formatVND(item.approvedAmount)}</span></Td>
                    <Td><span className="text-xs text-slate-500">{item.activeMonths.join(', ')}</span></Td>
                  </Tr>
                ))}
              </Table>
            ) : (
              <div className="px-4 py-6 text-center text-sm text-slate-400">No items</div>
            )}
            <div className="px-4 py-2.5 border-t border-gray-100 bg-gray-50 text-right text-sm font-semibold text-slate-700">
              Subtotal: {formatVND(section.items.reduce((s, i) => s + i.approvedAmount, 0))}
            </div>
          </Card>
        )) : (
          <Card className="p-8 text-center text-slate-400">No budget sections for this plan.</Card>
        )}
      </div>

      {/* Total */}
      <Card className="p-4 mb-5 flex justify-end">
        <div className="text-right">
          <p className="text-xs text-slate-500 uppercase">Plan Total</p>
          <p className="text-2xl font-bold text-slate-900">{formatVND(plan.total)}</p>
        </div>
      </Card>

      {/* Comments */}
      <Card className="p-5">
        <p className="text-sm font-semibold text-slate-800 mb-3">Review Comments</p>
        <div className="space-y-3 mb-4">
          {[{ author: 'Michael Chen', time: '18 Aug 2026, 10:00', body: 'Reviewing this plan. Items appear reasonable.' }].map((c, i) => (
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
        <textarea className="w-full border border-gray-300 rounded p-3 text-sm h-20 resize-none focus:outline-none focus:ring-2 focus:ring-blue-500" value={comment} onChange={e => setComment(e.target.value)} placeholder="Add a review comment..." />
        <div className="flex justify-end mt-2"><Button size="sm" variant="primary" onClick={() => { setComment(''); toast('Comment posted'); }}>Post Comment</Button></div>
      </Card>

      {/* Approve Confirm */}
      {approveConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40" onClick={() => setApproveConfirm(false)} />
          <div className="relative bg-white rounded-md shadow-xl w-full max-w-sm p-6">
            <h2 className="text-base font-semibold mb-3">Approve Budget Plan</h2>
            <p className="text-sm text-slate-700 mb-4">Approving this plan sets {formatVND(plan.total)} as the Approved Amount. This decision applies to the whole plan.</p>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setApproveConfirm(false)}>Cancel</Button>
              <Button variant="primary" onClick={approve}>Approve Plan</Button>
            </div>
          </div>
        </div>
      )}

      {/* Reject Modal */}
      <Modal open={rejectModal} onClose={() => setRejectModal(false)} title="Reject Budget Plan" size="sm"
        footer={<div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setRejectModal(false)}>Cancel</Button><Button variant="destructive" onClick={reject}>Reject Plan</Button></div>}
      >
        <Textarea label="Reason for Rejection (required)" value={note} onChange={e => { setNote(e.target.value); setNoteError(''); }} error={noteError} placeholder="Explain why this plan is being rejected..." />
      </Modal>

      {/* Request Changes Modal */}
      <Modal open={changesModal} onClose={() => setChangesModal(false)} title="Request Changes" size="sm"
        footer={<div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setChangesModal(false)}>Cancel</Button><Button variant="primary" onClick={requestChanges}>Send Request</Button></div>}
      >
        <Textarea label="Instructions (required)" value={note} onChange={e => { setNote(e.target.value); setNoteError(''); }} error={noteError} placeholder="Describe what changes are needed..." />
      </Modal>
    </div>
  );
}
