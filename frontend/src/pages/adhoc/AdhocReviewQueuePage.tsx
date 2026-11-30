import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  Breadcrumbs,
  Card,
  EmptyBlock,
  ErrorBlock,
  LoadingBlock,
  PaginationBar,
} from '@/components/common/kit';
import { useClubs, useSubmissions } from '@/features/budget-review/api/useReview';
import {
  AdhocStatusBadge,
  ADHOC_STATUSES,
  adhocStatusLabel,
} from '@/features/adhoc/AdhocStatusBadge';
import { useAdhocRequests, type AdhocStatus } from '@/features/adhoc/api';
import { formatDateTime, formatVnd } from '@/utils/format';

const PAGE_SIZE = 10;
const GRID =
  'grid-cols-[150px_minmax(140px,1fr)_minmax(200px,2fr)_70px_150px_170px_160px_80px]';

/** Chairman / FC: ad-hoc requests sent by the clubs during the operation year. */
export default function AdhocReviewQueuePage() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<AdhocStatus | ''>('');
  const [page, setPage] = useState(1);
  const list = useAdhocRequests({ page, limit: PAGE_SIZE, status: status || undefined });
  const rows = useMemo(() => list.data?.rows ?? [], [list.data]);
  const clubs = useClubs();
  const clubName = new Map((clubs.data ?? []).map((c) => [c.id, c.name]));
  // latest round of each request of this page (number, date, total)
  const latestIds = rows.map((r) => r.latestSubmissionId).filter((id): id is string => Boolean(id));
  const rounds = useSubmissions({ ids: latestIds.join(','), limit: PAGE_SIZE }, latestIds.length > 0);
  const roundOf = new Map((rounds.data?.rows ?? []).map((s) => [s.id, s]));

  return (
    <div className="flex flex-col gap-4">
      <div>
        <Breadcrumbs items={[{ label: 'Event Operation' }, { label: 'Ad-hoc Plan Review' }]} />
        <h1 className="mt-2 text-[24px] font-bold text-text-primary">Ad-hoc Plan Review</h1>
      </div>

      <div className="flex flex-wrap gap-2">
        {(['', ...ADHOC_STATUSES.filter((s) => s !== 'DRAFT')] as Array<AdhocStatus | ''>).map(
          (s) => (
            <button
              key={s || 'all'}
              type="button"
              onClick={() => {
                setStatus(s);
                setPage(1);
              }}
              className={cn(
                'rounded px-3 py-1.5 text-[11px] font-bold tracking-wider uppercase',
                status === s
                  ? 'bg-[#103633] text-white'
                  : 'bg-white text-[#4A5568] ring-1 ring-[#E2E8F0] hover:bg-[#F7FAFA]',
              )}
            >
              {s ? adhocStatusLabel(s) : 'All'}
            </button>
          ),
        )}
      </div>

      <Card className="overflow-hidden">
        {list.isLoading ? (
          <LoadingBlock label="Loading ad-hoc requests…" />
        ) : list.isError ? (
          <ErrorBlock
            message="Ad-hoc requests could not be loaded."
            onRetry={() => list.refetch()}
          />
        ) : rows.length === 0 ? (
          <EmptyBlock
            title="No ad-hoc request"
            hint="Requests show up here once a club sends them."
          />
        ) : (
          <>
            <div
              className={`grid ${GRID} gap-3 border-b border-[#EDF2F7] bg-[#F7FAFA] px-5 py-2.5 text-[10px] font-bold tracking-wider text-text-muted uppercase`}
            >
              <span>Code</span>
              <span>Club</span>
              <span>Event</span>
              <span className="text-center">Round</span>
              <span className="text-right">Total</span>
              <span>Status</span>
              <span>Submitted</span>
              <span />
            </div>
            {rows.map((r) => {
              const round = r.latestSubmissionId ? roundOf.get(r.latestSubmissionId) : undefined;
              const open = () =>
                r.latestSubmissionId && navigate(`/adhoc-review/${r.latestSubmissionId}`);
              return (
                <div
                  key={r.id}
                  onClick={open}
                  className={`grid ${GRID} cursor-pointer items-center gap-3 border-b border-[#F1F5F5] px-5 py-3 text-[13px] last:border-b-0 hover:bg-[#F9FCFC]`}
                >
                  <span className="font-mono text-[12px] font-semibold">{r.code}</span>
                  <span className="truncate text-text-secondary">
                    {clubName.get(r.clubId) ?? '…'}
                  </span>
                  <span className="truncate font-semibold text-text-primary">{r.title}</span>
                  <span className="text-center font-mono text-[12px]">
                    {round ? `#${round.sequenceNo}` : '—'}
                  </span>
                  <span className="text-right font-semibold tabular-nums">
                    {round ? `${formatVnd(round.snapshotTotal)} ₫` : '—'}
                  </span>
                  <span>
                    <AdhocStatusBadge status={r.status} />
                  </span>
                  <span className="text-[12px] text-text-muted">
                    {round ? formatDateTime(round.submittedAt) : '—'}
                  </span>
                  <span className="flex items-center justify-end gap-1 text-[12px] font-semibold text-[#103633]">
                    {r.status === 'SUBMITTED' ? 'Review' : 'Open'} <ArrowRight size={12} />
                  </span>
                </div>
              );
            })}
            {list.data && (
              <PaginationBar
                pagination={list.data.pagination}
                noun="requests"
                onPageChange={setPage}
              />
            )}
          </>
        )}
      </Card>
    </div>
  );
}
