import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { ArrowRight, ChevronRight, FilePenLine, Lock, MessageSquare, ScrollText, Send, Undo2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { apiErrorMessage } from '@/utils/api-error';
import { formatDateTime, formatVnd } from '@/utils/format';
import {
  ResolveToggle,
  ReviewChatModal,
  describeTarget,
  useComments,
  fieldLabel,
  useReviewItems,
  useSubmission,
  useSubmissions,
  useWithdraw,
} from '@/features/budget-review';
import type { ReviewItem, ReviewSubmission, SubmissionStatus } from '@/types/planning';
import { useCurrentPlan } from '../hooks/useCurrentPlan';
import { StatusBadge } from './StatusBadge';
import { SubmitPlanDialog } from './SubmitPlanDialog';
import { PaginationBar } from './PaginationBar';
import type { Pagination } from '@/types/planning';

const SUBMISSION_STYLE: Record<SubmissionStatus, { label: string; className: string }> = {
  PENDING: { label: 'Pending review', className: 'bg-[#FFFAEB] text-[#B7791F] border-[#F6E05E]' },
  IN_REVIEW: { label: 'In review', className: 'bg-[#EBF8FF] text-[#2B6CB0] border-[#90CDF4]' },
  CHANGES_REQUESTED: { label: 'Changes requested', className: 'bg-[#FFF5F5] text-[#C53030] border-[#FEB2B2]' },
  APPROVED: { label: 'Approved', className: 'bg-[#F0FFF4] text-[#276749] border-[#9AE6B4]' },
  REJECTED: { label: 'Rejected', className: 'bg-[#2D3748] text-white border-[#2D3748]' },
  WITHDRAWN: { label: 'Withdrawn', className: 'bg-[#EDF2F7] text-[#4A5568] border-[#CBD5E0]' },
};

const TYPE_LABEL = { ORIGIN: 'Original', RESUBMIT: 'Resubmission', ADDITION: 'Adjustment' } as const;

function SubmissionBadge({ status }: { status: SubmissionStatus }) {
  const s = SUBMISSION_STYLE[status];
  return <span className={cn('inline-flex px-2 py-0.5 rounded border text-[10px] font-bold uppercase tracking-wider whitespace-nowrap', s.className)}>{s.label}</span>;
}

const PAGE_SIZE = 10;
const GRID = 'grid-cols-[0.6fr_1fr_1.3fr_1.1fr_1.4fr_1fr]';

export function SubmissionsTab({
  rows,
  pagination,
  onPageChange,
  onWithdraw,
  withdrawing,
  openPath = (id) => `/planning/feedback/${id}`,
}: {
  rows: ReviewSubmission[];
  /** where a round opens (the plan's workbench by default) */
  openPath?: (id: string) => string;
  pagination?: Pagination;
  onPageChange: (page: number) => void;
  onWithdraw: (id: string) => void;
  withdrawing: boolean;
}) {
  const navigate = useNavigate();
  return (
    <div className="bg-white rounded-lg border border-[#EDF2F7] shadow-sm">
      <div>
        <div>
          <div className={`grid ${GRID} gap-3 px-4 py-2.5 bg-[#F7FAFA] border-b border-[#EDF2F7] text-[10px] font-semibold uppercase tracking-wider text-text-muted`}>
            <span>Round</span>
            <span>Type</span>
            <span>Submitted</span>
            <span>Total</span>
            <span>Status</span>
            <span className="text-right">Action</span>
          </div>
          {rows.map((s) => (
            <div
              key={s.id}
              onClick={() => navigate(openPath(s.id))}
              className={`grid ${GRID} gap-3 px-4 py-3 border-b border-[#F1F5F5] items-center text-[13px] cursor-pointer hover:bg-[#F9FCFC]`}
            >
              <span className="font-mono font-semibold">#{s.sequenceNo}</span>
              <span className="text-[12px] font-semibold text-text-secondary">{TYPE_LABEL[s.submitType]}</span>
              <span className="text-[12px] text-text-secondary">{formatDateTime(s.submittedAt)}</span>
              <span>
                <span className="tabular-nums font-semibold">{formatVnd(s.snapshotTotal)} ₫</span>
                {s.deltaTotal !== null && Number(s.deltaTotal) !== 0 && (
                  <span className={cn('block text-[11px] tabular-nums', Number(s.deltaTotal) > 0 ? 'text-[#C05621]' : 'text-[#276749]')}>
                    {Number(s.deltaTotal) > 0 ? '+' : ''}
                    {formatVnd(s.deltaTotal)}
                  </span>
                )}
              </span>
              <span className="flex items-center gap-1.5">
                <SubmissionBadge status={s.status} />
                {/* The note (Chairman decision, else the club note) only on hover */}
                {s.decisionNote && (
                  <span className="group/note relative" onClick={(e) => e.stopPropagation()}>
                    <MessageSquare size={14} className="text-[#A0AEC0] group-hover/note:text-[#103633]" />
                    <span className="invisible group-hover/note:visible absolute left-1/2 top-full z-30 mt-1.5 w-72 -translate-x-1/2 rounded-md border border-[#E2E8F0] bg-white p-3 text-[12px] text-[#2D3748] shadow-xl whitespace-pre-wrap">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-[#718096]">
                        Chairman note
                      </span>
                      {s.decisionNote}
                    </span>
                  </span>
                )}
              </span>
              <span className="flex items-center justify-end gap-2" onClick={(e) => e.stopPropagation()}>
                {s.status === 'PENDING' && (
                  <button
                    type="button"
                    disabled={withdrawing}
                    onClick={() => onWithdraw(s.id)}
                    className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold border border-[#E2E8F0] rounded-md hover:bg-[#F7FAFA]"
                  >
                    <Undo2 size={12} /> Withdraw
                  </button>
                )}
                <Link to={openPath(s.id)} className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#103633] hover:underline">
                  Open <ArrowRight size={12} />
                </Link>
              </span>
            </div>
          ))}
          {rows.length === 0 && <div className="py-12 text-center text-[13px] text-text-muted">The plan has not been submitted yet.</div>}
        </div>
      </div>
      {pagination && <PaginationBar pagination={pagination} noun="rounds" onPageChange={onPageChange} />}
    </div>
  );
}

const REQ_GRID = 'grid-cols-[minmax(160px,1.3fr)_120px_minmax(160px,2fr)_90px_150px]';

/** The change requests of a submission as a list; a row opens its discussion in a dialog where the club replies. */
export function CommentsTab({ submission, writable }: { submission: ReviewSubmission | undefined; /** latest round still waiting for the club's fix */ writable: boolean }) {
  const detail = useSubmission(submission?.id);
  const items = useReviewItems(submission?.id);
  const requests = (items.data ?? []).filter((i) => i.decision === 'CHANGE_REQUESTED' || i.decision === 'REJECTED');
  const comments = useComments(submission?.id);
  const [open, setOpen] = useState<ReviewItem | null>(null);
  // Only the latest round, still waiting for the club's fix, can be marked resolved or answered
  const latest = writable;

  if (!submission) return <div className="bg-white rounded-lg border border-[#EDF2F7] py-12 text-center text-[13px] text-text-muted">No submission yet.</div>;
  return (
    <div className="flex flex-col gap-3">
      <div className="bg-white rounded-lg border border-[#EDF2F7] shadow-sm px-4 py-3 flex items-center justify-between">
        <span className="text-[13px] text-text-secondary">
          Round <strong>#{submission.sequenceNo}</strong> · {TYPE_LABEL[submission.submitType]} · {formatDateTime(submission.submittedAt)}
        </span>
        <SubmissionBadge status={submission.status} />
      </div>
      {submission.decisionNote && (
        <div className="rounded-md border border-[#FBD38D] bg-[#FFFAF0] px-4 py-3 text-[13px] text-[#744210]">
          <strong>Chairman:</strong> {submission.decisionNote}
        </div>
      )}
      {requests.length === 0 && (
        <div className="bg-white rounded-lg border border-[#EDF2F7] py-10 text-center text-[13px] text-text-muted">No change request on this round.</div>
      )}
      {requests.length > 0 && (
        <div className="bg-white rounded-lg border border-[#EDF2F7] shadow-sm">
          <div className="flex items-center justify-between px-4 py-2.5 bg-[#F7FAFA] border-b border-[#EDF2F7] rounded-t-lg">
            <span className="text-[11px] font-bold uppercase tracking-wider text-text-secondary">Chairman change requests ({requests.length})</span>
            <span className="text-[11px] text-text-muted">{requests.filter((r) => r.clubResolvedAt).length} / {requests.length} resolved</span>
          </div>
          <div className={`grid ${REQ_GRID} gap-3 px-4 py-2 border-b border-[#EDF2F7] text-[10px] font-semibold uppercase tracking-wider text-text-muted`}>
            <span>Target</span>
            <span>Field</span>
            <span>Reason</span>
            <span className="text-center">Messages</span>
            <span className="text-right">Status</span>
          </div>
          {requests.map((r) => {
            const target = describeTarget(detail.data?.snapshot, r.targetType, r.targetId);
            const count = (comments.data ?? []).filter((c) => c.reviewItemId === r.id).length;
            return (
              <div
                key={r.id}
                onClick={() => setOpen(r)}
                className={cn(
                  `grid ${REQ_GRID} gap-3 px-4 py-3 border-b border-[#F1F5F5] last:border-b-0 items-center text-[13px] cursor-pointer hover:bg-[#F9FCFC]`,
                  r.clubResolvedAt ? 'border-l-4 border-l-[#68D391]' : 'border-l-4 border-l-[#F6AD55]',
                )}
              >
                <span className="min-w-0">
                  <span className="block font-bold text-text-primary truncate">{target.label}</span>
                  <span className="block text-[11px] text-text-muted truncate">{target.context}</span>
                </span>
                <span className="text-[12px] text-text-secondary">{fieldLabel(r.fieldName)}</span>
                <span className="text-[12px] text-text-secondary truncate" title={r.comment ?? ''}>{r.comment || '—'}</span>
                <span className="flex justify-center">
                  <span className="inline-flex items-center gap-1 rounded-md border border-[#CBD5E0] px-2 py-0.5 text-[11px] font-semibold text-[#103633]">
                    <MessageSquare size={12} /> {count}
                  </span>
                </span>
                <span className="flex justify-end">
                  <ResolveToggle item={r} disabled={!latest} />
                </span>
              </div>
            );
          })}
        </div>
      )}
      {open && (
        <ReviewChatModal
          submissionId={submission.id}
          reviewItem={requests.find((r) => r.id === open.id) ?? open}
          title={describeTarget(detail.data?.snapshot, open.targetType, open.targetId).label}
          subtitle={`${fieldLabel(open.fieldName)} · ${describeTarget(detail.data?.snapshot, open.targetType, open.targetId).context}`}
          canWrite={latest}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  );
}

/** Club side: rounds sent to the Chairman, the change requests with replies, and sending the next round. */
export function FeedbackView() {
  const navigate = useNavigate();
  const current = useCurrentPlan();
  const plan = current.plan;
  const [page, setPage] = useState(1);
  const submissions = useSubmissions({ budgetPlanId: plan?.id, page, limit: PAGE_SIZE }, Boolean(plan));
  // The Comment tab follows the last round with change requests, else the latest one, whatever the page
  const latestRound = useSubmissions({ budgetPlanId: plan?.id, page: 1, limit: 1 }, Boolean(plan));
  const changesRound = useSubmissions({ budgetPlanId: plan?.id, status: 'CHANGES_REQUESTED', page: 1, limit: 1 }, Boolean(plan));
  const withdraw = useWithdraw();
  const [tab, setTab] = useState<'submissions' | 'comments'>('submissions');
  const [submitting, setSubmitting] = useState(false);

  const rows = useMemo(() => submissions.data?.rows ?? [], [submissions.data]);
  // The round to discuss: the last one with change requests, else the latest.
  const focus = changesRound.data?.rows[0] ?? latestRound.data?.rows[0];
  const crumb =
    plan?.status === 'CHANGES_REQUESTED'
      ? 'Fix Request Adjustment (Chairman asked for fixes)'
      : current.isAdjusting
        ? 'Adjustment Request (approved plan)'
        : 'Submissions';

  const sendLabel = current.submitKind === 'RESUBMIT' ? 'Send fixes to Chairman' : current.submitKind === 'ADDITION' ? 'Send adjustment to Chairman' : 'Submit plan to Chairman';

  return (
    <div className="flex flex-col gap-4">
      <div>
        <nav className="flex items-center gap-1.5 text-[12px] text-text-muted flex-wrap">
          <Link to="/planning/budget" className="hover:text-[#103633] hover:underline">
            Club budget plan
          </Link>
          <ChevronRight size={12} className="opacity-60" />
          <span>Budget Adjustment</span>
          <ChevronRight size={12} className="opacity-60" />
          <span className="flex items-center gap-1.5 font-semibold text-text-primary">
            {plan?.status === 'CHANGES_REQUESTED' && <span className="size-1.5 rounded-full bg-[#E53E3E]" />}
            {crumb}
          </span>
        </nav>
        <div className="flex items-center justify-between gap-3 mt-1.5 flex-wrap">
          <div className="flex items-center gap-3">
            <h1 className="text-[22px] font-bold tracking-tight text-text-primary">
              Budget Plan Adjustment {current.fiscalYear ? `FY${current.fiscalYear.year}` : ''}
            </h1>
            {plan && <StatusBadge status={plan.status} />}
            {plan?.hasPendingAdjustment && (
              <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold tracking-widest uppercase bg-[#FAF5FF] text-[#553C9A] border border-[#D6BCFA]">
                Adjustment pending
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/planning/budget')}
              disabled={!current.canEdit}
              title={current.canEdit ? undefined : 'The plan is waiting for the Chairman and cannot be edited now'}
              className="flex items-center gap-2 px-4 py-2 text-[13px] font-bold text-white bg-[#103633] rounded-md hover:bg-[#164844] disabled:bg-[#A0AEC0] disabled:cursor-not-allowed"
            >
              <FilePenLine size={14} /> Edit the plan
            </button>
            <button
              type="button"
              onClick={() => setSubmitting(true)}
              disabled={!current.canSubmit}
              title={current.submitBlocker ?? undefined}
              className="flex items-center gap-2 px-4 py-2 text-[13px] font-bold text-white bg-[#103633] rounded-md hover:bg-[#164844] disabled:bg-[#A0AEC0] disabled:cursor-not-allowed"
            >
              <Send size={14} /> {sendLabel}
            </button>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg border border-[#EDF2F7] shadow-sm px-4">
        <div className="flex items-center gap-6">
          {(
            [
              { key: 'submissions', label: 'Submission List', icon: <ScrollText size={15} />, count: submissions.data?.pagination.total ?? rows.length },
              { key: 'comments', label: 'Comment', icon: <MessageSquare size={15} />, count: null },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={cn(
                'flex items-center gap-2 py-3 text-[13px] font-bold border-b-2 -mb-px transition-colors',
                tab === t.key ? 'border-[#103633] text-[#103633]' : 'border-transparent text-text-muted hover:text-text-primary',
              )}
            >
              {t.icon}
              {t.label}
              {t.count !== null && <span className="rounded-full bg-[#EDF2F7] px-1.5 text-[10px] font-bold text-text-muted">{t.count}</span>}
            </button>
          ))}
        </div>
      </div>

      {submissions.isLoading || current.isLoading ? (
        <p className="py-10 text-center text-[13px] text-text-muted">Loading…</p>
      ) : tab === 'submissions' ? (
        <SubmissionsTab
          rows={rows}
          pagination={submissions.data?.pagination}
          onPageChange={setPage}
          withdrawing={withdraw.isPending}
          onWithdraw={(id) =>
            withdraw.mutate(id, {
              onSuccess: () => toast.success('Submission withdrawn. You can edit the plan again.'),
              onError: (e) => toast.error(apiErrorMessage(e)),
            })
          }
        />
      ) : (
        <CommentsTab
          submission={focus}
          writable={Boolean(focus && plan && focus.id === plan.latestSubmissionId && focus.status === 'CHANGES_REQUESTED' && current.isClubMember)}
        />
      )}

      {submitting && plan && <SubmitPlanDialog plan={plan} kind={current.submitKind} onClose={() => setSubmitting(false)} />}
    </div>
  );
}
