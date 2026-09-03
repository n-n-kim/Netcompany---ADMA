import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { formatVND } from '../../data/mock';
import { PageHeader, Button, Card, Badge, Table, Tr, Td, TimelineEntry, ConfirmDialog, Textarea, Modal, Alert } from '../../components/ui';

export default function AdjustmentDetail() {
  const { requestId } = useParams();
  const { state, dispatch, toast } = useApp();
  const navigate = useNavigate();
  const [rejectModal, setRejectModal] = useState(false);
  const [rejectNote, setRejectNote] = useState('');
  const [confirmAction, setConfirmAction] = useState<'approve' | 'withdraw' | null>(null);
  const [noteError, setNoteError] = useState('');

  const req = state.adjustments.find(r => r.id === requestId);
  if (!req) return <div className="p-8 text-slate-500">Request not found.</div>;

  const canReview = state.role === 'chairman';
  const canWithdraw = (state.role === 'club_owner' || state.role === 'contributor') && req.status === 'Submitted';

  const handleApprove = () => {
    dispatch({ type: 'UPDATE_ADJUSTMENT_STATUS', id: req.id, status: 'Approved' });
    toast('Adjustment request approved');
    setConfirmAction(null);
  };

  const handleReject = () => {
    if (!rejectNote.trim()) { setNoteError('Review note is required when rejecting'); return; }
    dispatch({ type: 'UPDATE_ADJUSTMENT_STATUS', id: req.id, status: 'Rejected' });
    toast('Adjustment request rejected');
    setRejectModal(false);
  };

  const handleWithdraw = () => {
    dispatch({ type: 'UPDATE_ADJUSTMENT_STATUS', id: req.id, status: 'Draft' });
    toast('Request withdrawn');
    setConfirmAction(null);
  };

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Budget Planning' }, { label: 'Adjustments', href: '/budget/adjustments' }, { label: req.code }]}
        title={req.code}
        subtitle={`${req.club} · ${req.requestType}`}
        action={
          <div className="flex gap-2">
            {canWithdraw && <Button variant="destructive" onClick={() => setConfirmAction('withdraw')}>Withdraw</Button>}
            {canReview && req.status === 'Submitted' && (
              <>
                <Button variant="destructive" onClick={() => setRejectModal(true)}>Reject</Button>
                <Button variant="primary" onClick={() => setConfirmAction('approve')}>Approve</Button>
              </>
            )}
          </div>
        }
      />
      <div className="grid grid-cols-3 gap-5">
        <div className="col-span-2 space-y-5">
          {/* Header */}
          <Card className="p-5">
            <div className="grid grid-cols-3 gap-4 text-sm">
              <div><p className="text-xs text-slate-500 uppercase mb-1">Status</p><Badge status={req.status} /></div>
              <div><p className="text-xs text-slate-500 uppercase mb-1">Requested By</p><p className="font-medium">{req.requestedBy}</p></div>
              <div><p className="text-xs text-slate-500 uppercase mb-1">Submitted At</p><p className="font-medium">{req.submittedAt ?? '—'}</p></div>
              <div className="col-span-3"><p className="text-xs text-slate-500 uppercase mb-1">Budget Plan</p><p className="font-medium">{req.planTitle}</p></div>
              <div className="col-span-3">
                <p className="text-xs text-slate-500 uppercase mb-1">Justification</p>
                <p className="text-sm text-slate-700 bg-gray-50 rounded p-3">{req.justification || '—'}</p>
              </div>
            </div>
          </Card>

          {/* Items */}
          <Card className="overflow-hidden">
            <div className="px-5 py-3 border-b border-gray-100">
              <p className="text-sm font-semibold text-slate-800">Adjustment Items</p>
            </div>
            <Table headers={['Budget Item', 'Current Approved Amount', 'Proposed Amount', 'Reason']}>
              {req.items.map(item => (
                <Tr key={item.id}>
                  <Td><span className="font-medium">{item.budgetItem}</span></Td>
                  <Td>{formatVND(item.currentApproved)}</Td>
                  <Td>
                    <span className={`font-medium ${item.proposed > item.currentApproved ? 'text-green-700' : item.proposed < item.currentApproved ? 'text-red-600' : ''}`}>
                      {formatVND(item.proposed)}
                    </span>
                  </Td>
                  <Td><span className="text-slate-500">{item.reason}</span></Td>
                </Tr>
              ))}
            </Table>
          </Card>

          {/* Comments */}
          <Card className="p-5">
            <p className="text-sm font-semibold text-slate-800 mb-3">Comments</p>
            <textarea className="w-full border border-gray-300 rounded p-3 text-sm resize-none h-20 focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="Add a comment..." />
            <div className="flex justify-end mt-2"><Button variant="primary" size="sm">Post Comment</Button></div>
          </Card>
        </div>

        {/* Activity */}
        <Card className="p-5 h-fit">
          <p className="text-sm font-semibold text-slate-800 mb-3">Activity History</p>
          {req.status === 'Approved' && <TimelineEntry title="Request Approved" sub="Michael Chen" time="01 Aug 2026, 11:00" />}
          {req.submittedAt && <TimelineEntry title="Request Submitted" sub={req.requestedBy} time={req.submittedAt} />}
          <TimelineEntry title="Request Created" sub={req.requestedBy} time="30 Jul 2026, 09:00" last />
        </Card>
      </div>

      {/* Approve confirm */}
      <ConfirmDialog
        open={confirmAction === 'approve'}
        title="Approve Adjustment Request"
        message={`Approving this request will update the latest Approved Amount for the affected budget items. This action cannot be undone.`}
        confirmLabel="Approve"
        variant="primary"
        onConfirm={handleApprove}
        onCancel={() => setConfirmAction(null)}
      />

      {/* Withdraw confirm */}
      <ConfirmDialog
        open={confirmAction === 'withdraw'}
        title="Withdraw Request"
        message="This will move the request back to Draft status."
        confirmLabel="Withdraw"
        variant="danger"
        onConfirm={handleWithdraw}
        onCancel={() => setConfirmAction(null)}
      />

      {/* Reject modal */}
      <Modal
        open={rejectModal}
        onClose={() => setRejectModal(false)}
        title="Reject Adjustment Request"
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setRejectModal(false)}>Cancel</Button>
            <Button variant="destructive" onClick={handleReject}>Reject Request</Button>
          </div>
        }
      >
        <Textarea
          label="Review Note (required)"
          value={rejectNote}
          onChange={e => { setRejectNote(e.target.value); setNoteError(''); }}
          error={noteError}
          placeholder="Explain the reason for rejection..."
        />
      </Modal>
    </div>
  );
}
