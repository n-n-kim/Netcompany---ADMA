import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ArrowRight, Plus } from 'lucide-react';
import { useRole } from '@/features/auth';
import { useCurrentFiscalYears } from '@/features/fiscal-year';
import {
  Breadcrumbs,
  Button,
  Card,
  EmptyBlock,
  ErrorBlock,
  LoadingBlock,
  PaginationBar,
} from '@/components/common/kit';
import { frequencyLabel } from '@/features/budget-planning/utils/buildSetupPlan';
import { AdhocStatusBadge } from '@/features/adhoc/AdhocStatusBadge';
import { useAdhocEvents, useAdhocRequests } from '@/features/adhoc/api';
import { formatDateTime, formatVnd } from '@/utils/format';

const PAGE_SIZE = 10;
const GRID = 'grid-cols-[150px_minmax(200px,2fr)_minmax(170px,1.2fr)_150px_170px_150px_80px]';
const fmt = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

/** Club side: ad-hoc events (one per request) added during the year being operated. */
export default function AdhocPlanPage() {
  const navigate = useNavigate();
  const { isClubOwner } = useRole();
  const years = useCurrentFiscalYears();
  const operating = years.data?.operating ?? null;
  const [page, setPage] = useState(1);
  const list = useAdhocRequests({ page, limit: PAGE_SIZE });
  const rows = useMemo(() => list.data?.rows ?? [], [list.data]);
  const events = useAdhocEvents(rows.map((r) => r.id));
  const eventOf = useMemo(
    () => new Map((events.data?.rows ?? []).map((e) => [e.adhocRequestId, e])),
    [events.data],
  );
  const create = () => navigate('/planning/adhoc/new');

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <Breadcrumbs items={[{ label: 'Budget Planning' }, { label: 'Ad-hoc Plan' }]} />
          <h1 className="mt-2 flex items-center gap-2 text-[24px] font-bold text-text-primary">
            Ad-hoc Plan
            {operating && (
              <span className="text-[16px] font-medium text-text-muted">(FY{operating.year})</span>
            )}
          </h1>
        </div>
        {isClubOwner && (
          <Button
            onClick={create}
            disabled={!operating}
            title={operating ? undefined : 'No fiscal year is running now'}
          >
            <Plus size={14} /> New ad-hoc event
          </Button>
        )}
      </div>

      <Card className="overflow-hidden">
        {list.isLoading ? (
          <LoadingBlock label="Loading ad-hoc events…" />
        ) : list.isError ? (
          <ErrorBlock message="Ad-hoc events could not be loaded." onRetry={() => list.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyBlock
            title="No ad-hoc event yet"
            hint={`Need an event that is not in the FY${operating?.year ?? ''} plan? Create it here and send it to the Chairman.`}
            action={
              isClubOwner && operating ? (
                <Button size="sm" onClick={create}>
                  <Plus size={13} /> New ad-hoc event
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <div
              className={`grid ${GRID} gap-3 border-b border-[#EDF2F7] bg-[#F7FAFA] px-5 py-2.5 text-[10px] font-bold tracking-wider text-text-muted uppercase`}
            >
              <span>Code</span>
              <span>Event</span>
              <span>Schedule</span>
              <span className="text-right">Approved total</span>
              <span>Status</span>
              <span>Last update</span>
              <span />
            </div>
            {rows.map((r) => {
              const e = eventOf.get(r.id);
              return (
                <div
                  key={r.id}
                  onClick={() => navigate(`/planning/adhoc/${r.id}`)}
                  className={`grid ${GRID} cursor-pointer items-center gap-3 border-b border-[#F1F5F5] px-5 py-3 text-[13px] last:border-b-0 hover:bg-[#F9FCFC]`}
                >
                  <span className="font-mono text-[12px] font-semibold text-text-primary">
                    {r.code}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-text-primary">
                      {r.title}
                    </span>
                    <span className="block truncate text-[11px] text-text-muted">
                      {e?.location ?? '—'}
                    </span>
                  </span>
                  <span className="text-[12px] text-text-secondary">
                    {e ? (
                      <>
                        {frequencyLabel(e.frequency, e.recurrenceRule)}
                        <span className="block text-[11px] text-text-muted">
                          {fmt(e.startDate)}
                          {e.endDate !== e.startDate && ` – ${fmt(e.endDate)}`}
                        </span>
                      </>
                    ) : (
                      events.isLoading ? '…' : <span className="text-text-muted italic">No event</span>
                    )}
                  </span>
                  <span className="text-right font-semibold tabular-nums">
                    {r.approvedTotal !== null ? `${formatVnd(r.approvedTotal)} ₫` : '—'}
                  </span>
                  <span>
                    <AdhocStatusBadge status={r.status} />
                  </span>
                  <span className="text-[12px] text-text-muted">{formatDateTime(r.updatedAt)}</span>
                  <Link
                    to={`/planning/adhoc/${r.id}`}
                    onClick={(ev) => ev.stopPropagation()}
                    className="flex items-center justify-end gap-1 text-[12px] font-semibold text-[#103633] hover:underline"
                  >
                    Open <ArrowRight size={12} />
                  </Link>
                </div>
              );
            })}
            {list.data && (
              <PaginationBar
                pagination={list.data.pagination}
                noun="ad-hoc events"
                onPageChange={setPage}
              />
            )}
          </>
        )}
      </Card>
    </div>
  );
}
