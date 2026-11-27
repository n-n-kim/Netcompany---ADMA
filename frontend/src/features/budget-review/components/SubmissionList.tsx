import { useMemo } from 'react';
import { useNavigate } from 'react-router';
import { ArrowRight, MessageSquare } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Breadcrumbs, Card, EmptyBlock, ErrorBlock, LoadingBlock, PaginationBar, Vnd } from '@/components/common/kit';
import { formatDateTime } from '@/utils/format';
import type { SubmissionStatus, SubmitType } from '@/types/planning';
import { useReviewQueue, useSubmissions } from '../api/useReview';
import { useUrlFilters } from '../hooks/useUrlFilters';
import { SubmissionStatusPill, SubmitTypePill, useUserNames } from './ReviewUi';

const STATUSES: Array<SubmissionStatus | 'ALL'> = ['ALL', 'PENDING', 'IN_REVIEW', 'CHANGES_REQUESTED', 'APPROVED', 'REJECTED', 'WITHDRAWN'];
const TYPES: Array<SubmitType | 'ALL'> = ['ALL', 'ORIGIN', 'RESUBMIT', 'ADDITION'];
const GRID = 'grid-cols-[minmax(150px,1.6fr)_56px_110px_minmax(140px,1fr)_130px_minmax(170px,1fr)_40px]';

/** Every submission of every club for the planning year: originals, resubmissions and adjustments. */
export function SubmissionList() {
  const navigate = useNavigate();
  const { values, page, set } = useUrlFilters(['status', 'type', 'plan'] as const);
  const queue = useReviewQueue({});
  const fiscalYearId = queue.data?.fiscalYear?.id;
  const { data, isLoading, isError, refetch } = useSubmissions(
    {
      status: (values.status || undefined) as SubmissionStatus | undefined,
      submitType: (values.type || undefined) as SubmitType | undefined,
      budgetPlanId: values.plan || undefined,
      fiscalYearId,
      page,
    },
    Boolean(fiscalYearId),
  );
  const users = useUserNames();
  const planById = useMemo(() => new Map((queue.data?.rows ?? []).map((r) => [r.budgetPlanId, r])), [queue.data]);

  return (
    <div className="flex flex-col gap-5">
      <div>
        <Breadcrumbs items={[{ label: 'Budget Review' }, { label: 'Submissions' }]} />
        <h1 className="text-[24px] font-bold tracking-tight text-text-primary mt-1">
          Submissions {queue.data?.fiscalYear ? `— FY${queue.data.fiscalYear.year}` : ''}
        </h1>
        <p className="text-[13px] text-text-muted mt-0.5">History of every plan sent to you: first submissions, resubmissions after a change request and adjustment requests.</p>
      </div>

      <Card className="overflow-hidden">
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[#EDF2F7] flex-wrap text-[12px]">
          <select value={values.status || 'ALL'} onChange={(e) => set('status', e.target.value)} className="rounded-md border border-[#E2E8F0] px-2 py-1.5">
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s === 'ALL' ? 'All statuses' : s.replace('_', ' ').toLowerCase()}
              </option>
            ))}
          </select>
          <select value={values.type || 'ALL'} onChange={(e) => set('type', e.target.value)} className="rounded-md border border-[#E2E8F0] px-2 py-1.5">
            {TYPES.map((t) => (
              <option key={t} value={t}>
                {t === 'ALL' ? 'All types' : t === 'ORIGIN' ? 'Original' : t === 'RESUBMIT' ? 'Resubmission' : 'Adjustment'}
              </option>
            ))}
          </select>
          <select value={values.plan} onChange={(e) => set('plan', e.target.value)} className="rounded-md border border-[#E2E8F0] px-2 py-1.5">
            <option value="">All clubs</option>
            {(queue.data?.rows ?? []).map((r) => (
              <option key={r.budgetPlanId} value={r.budgetPlanId}>
                {r.clubName}
              </option>
            ))}
          </select>
        </div>

        {isLoading || queue.isLoading ? (
          <LoadingBlock />
        ) : isError || !data ? (
          <ErrorBlock message="Could not load the submissions" onRetry={refetch} />
        ) : (
          <div className="overflow-x-auto">
            <div className="min-w-[940px]">
              <div className={`grid ${GRID} gap-3 px-4 py-2.5 bg-[#F7FAFA] border-b border-[#EDF2F7] text-[10px] font-semibold uppercase tracking-wider text-text-muted`}>
                <span>Club</span>
                <span>Round</span>
                <span>Type</span>
                <span>Submitted</span>
                <span className="text-right">Total</span>
                <span>Status</span>
                <span className="text-right">Action</span>
              </div>
              {data.rows.map((s) => {
                const row = planById.get(s.budgetPlanId);
                return (
                  <div
                    key={s.id}
                    onClick={() => navigate(`/approval-queue/${s.id}`)}
                    className={`grid ${GRID} gap-3 px-4 py-3 border-b border-[#F1F5F5] items-center text-[13px] cursor-pointer hover:bg-[#F9FCFC]`}
                  >
                    <div className="min-w-0">
                      <p className="font-semibold truncate">{row?.clubName ?? '—'}</p>
                      <p className="text-[11px] font-mono text-text-muted">{row?.planCode}</p>
                    </div>
                    <span className="font-mono">#{s.sequenceNo}</span>
                    <SubmitTypePill type={s.submitType} />
                    <div className="text-[12px]">
                      <p>{formatDateTime(s.submittedAt)}</p>
                      <p className="text-[11px] text-text-muted">{users.get(s.submittedById)?.name}</p>
                    </div>
                    <div className="text-right">
                      <Vnd amount={s.snapshotTotal} className="font-semibold" />
                      {s.deltaTotal !== null && (
                        <p className={cn('text-[11px] tabular-nums', Number(s.deltaTotal) >= 0 ? 'text-[#C05621]' : 'text-[#276749]')}>
                          {Number(s.deltaTotal) >= 0 ? '+' : ''}
                          {new Intl.NumberFormat('vi-VN').format(Number(s.deltaTotal))}
                        </p>
                      )}
                    </div>
                    <span className="flex items-center gap-1.5">
                      <SubmissionStatusPill status={s.status} />
                      {/* Your decision note, only on hover */}
                      {s.decisionNote && (
                        <span className="group/note relative" onClick={(e) => e.stopPropagation()}>
                          <MessageSquare size={14} className="text-[#A0AEC0] group-hover/note:text-[#103633]" />
                          <span className="invisible group-hover/note:visible absolute right-0 top-full z-30 mt-1.5 w-72 rounded-md border border-[#E2E8F0] bg-white p-3 text-[12px] text-[#2D3748] shadow-xl whitespace-pre-wrap">
                            <span className="block text-[10px] font-bold uppercase tracking-wider text-[#718096]">
                              Your decision note
                            </span>
                            {s.decisionNote}
                          </span>
                        </span>
                      )}
                    </span>
                    <span className="text-right">
                      <ArrowRight size={14} className="inline text-text-muted" />
                    </span>
                  </div>
                );
              })}
              {data.rows.length === 0 && <EmptyBlock title="No submission yet" hint="Clubs appear here once they submit their plan." />}
            </div>
          </div>
        )}
        {data && <PaginationBar pagination={data.pagination} noun="submissions" onPageChange={(p) => set('page', p)} />}
      </Card>
    </div>
  );
}
