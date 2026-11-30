import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { ArrowRight, CheckCircle2, ClipboardList, Clock3, FileWarning, History, Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useReviewQueue } from '../api/useReview';
import { useQueueFilters, type QueueFilter } from '../hooks/useQueueFilters';
import { formatDateTime, formatVnd, percent } from '../utils/review';
import type { PlanQueueStatus } from '../types';
import { Breadcrumbs, ProgressBar, QueueStatusBadge } from './ReviewParts';
import { PaginationBar } from '@/components/common/kit';

const FILTERS: Array<{ key: QueueFilter; label: string }> = [
  { key: 'ALL', label: 'All' },
  { key: 'PENDING_REVIEW', label: 'Pending review' },
  { key: 'IN_REVIEW', label: 'In review' },
  { key: 'CHANGES_REQUESTED', label: 'Changes requested' },
  { key: 'APPROVED', label: 'Approved' },
  { key: 'REJECTED', label: 'Rejected' },
  { key: 'NOT_SUBMITTED', label: 'Not submitted' },
];

// Plans waiting for the Chairman come first.
const GRID = 'grid-cols-[minmax(200px,2fr)_105px_120px_52px_52px_125px_minmax(120px,1fr)_135px_90px]';

function KpiCard({
  icon,
  label,
  value,
  hint,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  value: number | string;
  hint: string;
  tone: string;
}) {
  return (
    <div className="bg-white rounded-lg border border-[#EDF2F7] shadow-sm p-4 flex items-start gap-3">
      <div className={cn('size-9 rounded-md flex items-center justify-center shrink-0', tone)}>{icon}</div>
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">{label}</p>
        <p className="text-[22px] font-bold text-text-primary leading-tight mt-0.5">{value}</p>
        <p className="text-[11px] text-text-muted mt-0.5">{hint}</p>
      </div>
    </div>
  );
}

/** Approval Queue: the budget plan of every club for the fiscal year (one plan per club). */
export function ApprovalQueueList() {
  const navigate = useNavigate();
  const { status, search, setStatus, setSearch } = useQueueFilters();
  // filtered, sorted and paged on the server; counts / requested total cover the whole year
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [status, search]);
  const queue = useReviewQueue({ status: status === 'ALL' ? undefined : status, q: search.trim() || undefined, page, limit: 10 });
  const { isLoading, isError } = queue;
  const fiscalYear = queue.data?.fiscalYear?.year;
  const pageRows = (queue.data?.rows ?? []).map((row) => ({ row, status: row.queueStatus, ownerName: row.ownerName ?? '—' }));
  const pagination = queue.data?.pagination;
  const counts = queue.data?.counts ?? {};
  const count = (s: PlanQueueStatus) => counts[s] ?? 0;
  const all = Object.values(counts).reduce((a, b) => a + b, 0);
  const awaiting = count('PENDING_REVIEW') + count('IN_REVIEW');
  const requested = queue.data?.requestedTotal ?? 0;

  return (
    <div className="flex flex-col gap-5">
      {/* Title */}
      <div className="flex items-end justify-between gap-4">
        <div>
          <Breadcrumbs items={[{ label: 'Budget Review' }, { label: 'Approval Queue' }]} />
          <h1 className="text-[24px] font-bold tracking-tight text-text-primary mt-1">Approval Queue</h1>
        </div>
        <button
          type="button"
          onClick={() => navigate('/submissions')}
          className="flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium text-text-muted border border-[#E2E8F0] rounded-md hover:bg-white hover:text-text-primary"
        >
          <History size={13} />
          Submission history
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        <KpiCard
          icon={<Clock3 size={18} />}
          tone="bg-[#FFFAEB] text-[#B7791F]"
          label="Awaiting review"
          value={awaiting}
          hint={`${count('PENDING_REVIEW')} new · ${count('IN_REVIEW')} in progress`}
        />
        <KpiCard
          icon={<FileWarning size={18} />}
          tone="bg-[#FFF5F5] text-[#C53030]"
          label="Changes requested"
          value={count('CHANGES_REQUESTED')}
          hint="Waiting for the club to resubmit"
        />
        <KpiCard
          icon={<CheckCircle2 size={18} />}
          tone="bg-[#F0FFF4] text-[#276749]"
          label="Approved"
          value={count('APPROVED')}
          hint={`${count('REJECTED')} rejected · ${count('NOT_SUBMITTED')} not submitted`}
        />
        <KpiCard
          icon={<ClipboardList size={18} />}
          tone="bg-[#EEF5F4] text-[#103633]"
          label="Requested budget"
          value={`${formatVnd(requested)} ₫`}
          hint="Latest submission of every club"
        />
      </div>

      {/* Table */}
      <div className="bg-white rounded-lg border border-[#EDF2F7] shadow-sm overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[#EDF2F7] flex-wrap">
          <div className="flex items-center gap-1 flex-wrap">
            {FILTERS.map((f) => {
              const n = f.key === 'ALL' ? all : count(f.key);
              const active = status === f.key;
              return (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setStatus(f.key)}
                  className={cn(
                    'flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[12px] font-semibold transition-colors',
                    active ? 'bg-[#103633] text-white' : 'text-text-muted hover:bg-[#F1F5F5] hover:text-text-primary',
                  )}
                >
                  {f.label}
                  <span
                    className={cn(
                      'rounded-full px-1.5 text-[10px] font-bold leading-4',
                      active ? 'bg-white/20 text-white' : 'bg-[#EDF2F7] text-text-muted',
                    )}
                  >
                    {n}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="relative">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-muted" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search club, plan code, owner…"
              className="w-64 pl-8 pr-3 py-1.5 text-[12px] rounded-md border border-[#E2E8F0] bg-[#F7FAFA] focus:bg-white focus:outline-none focus:border-[#103633]"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <div className="min-w-[1060px]">
            <div className={`grid ${GRID} gap-3 px-4 py-2.5 bg-[#F7FAFA] border-b border-[#EDF2F7] text-[10px] font-semibold uppercase tracking-wider text-text-muted`}>
              <span>Club</span>
              <span>Plan</span>
              <span>Submitted</span>
              <span className="text-center">Events</span>
              <span className="text-center">Annual</span>
              <span className="text-right">Total budget</span>
              <span>Review progress</span>
              <span>Status</span>
              <span className="text-right">Action</span>
            </div>

            {isLoading && <div className="py-12 text-center text-[13px] text-text-muted">Loading…</div>}
            {isError && <div className="py-12 text-center text-[13px] text-[#C53030]">Could not load the queue.</div>}
            {pageRows.map(({ row, status: s, ownerName }) => {
              const sub = row.latestSubmission;
              const submitted = Boolean(sub);
              const progress = row.progress ? percent(row.progress.approved, row.progress.total) : 0;
              const open = () => sub && navigate(`/approval-queue/${sub.id}`);
              const actionLabel = s === 'PENDING_REVIEW' || s === 'IN_REVIEW' ? 'Review' : 'View';
              const initials = row.clubName
                .split(' ')
                .map((w) => w[0])
                .join('')
                .slice(0, 3)
                .toUpperCase();
              return (
                <div
                  key={row.budgetPlanId}
                  onClick={open}
                  className={cn(
                    `grid ${GRID} gap-3 px-4 py-3 border-b border-[#F1F5F5] items-center text-[13px]`,
                    submitted ? 'cursor-pointer hover:bg-[#F9FCFC]' : 'opacity-70',
                  )}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="size-9 rounded-full bg-[#103633] text-white flex items-center justify-center text-[11px] font-bold shrink-0">{initials}</div>
                    <div className="min-w-0">
                      <p className="font-semibold text-text-primary truncate">{row.clubName}</p>
                      <p className="text-[11px] text-text-muted truncate">Owner: {ownerName}</p>
                    </div>
                  </div>
                  <div>
                    <p className="font-mono text-[12px] font-semibold text-text-primary">{row.planCode}</p>
                    <p className="text-[11px] text-text-muted">
                      {sub
                        ? `Round #${sub.sequenceNo} · ${sub.submitType === 'ORIGIN' ? 'Original' : sub.submitType === 'RESUBMIT' ? 'Resubmit' : 'Adjustment'}`
                        : 'Not submitted'}
                    </p>
                  </div>
                  <span className="text-[12px] text-text-secondary">{sub ? formatDateTime(sub.submittedAt) : '—'}</span>
                  <span className="text-center text-text-secondary">{row.eventCount}</span>
                  <span className="text-center text-text-secondary">{row.annualPurchaseCount}</span>
                  <span className="text-right tabular-nums font-semibold text-text-primary">{sub ? `${formatVnd(Number(sub.snapshotTotal))} ₫` : '—'}</span>
                  <div>
                    {submitted && row.progress ? (
                      <>
                        <div className="flex items-center justify-between text-[11px] text-text-muted mb-1">
                          <span>
                            {row.progress.approved}/{row.progress.total} approved
                          </span>
                          <span className="font-mono">{progress}%</span>
                        </div>
                        <ProgressBar value={progress} />
                      </>
                    ) : (
                      <span className="text-[11px] text-text-muted">{submitted ? '—' : 'Draft in progress'}</span>
                    )}
                  </div>
                  <span>
                    <QueueStatusBadge status={s} />
                  </span>
                  <span className="text-right">
                    {submitted ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          open();
                        }}
                        className={cn(
                          'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] font-semibold',
                          actionLabel === 'Review'
                            ? 'bg-[#103633] text-white hover:bg-[#164844]'
                            : 'border border-[#E2E8F0] text-text-secondary hover:bg-[#F7FAFA]',
                        )}
                      >
                        {actionLabel}
                        <ArrowRight size={13} />
                      </button>
                    ) : (
                      <span className="text-[11px] text-text-muted">Waiting for club</span>
                    )}
                  </span>
                </div>
              );
            })}

            {!isLoading && pageRows.length === 0 && (
              <div className="py-12 text-center text-[13px] text-text-muted">No plan matches this filter.</div>
            )}
            {pagination && <PaginationBar pagination={pagination} noun="plans" onPageChange={setPage} />}
          </div>
        </div>
      </div>
    </div>
  );
}
