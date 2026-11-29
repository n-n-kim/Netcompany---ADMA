import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';
import {
  CalendarDays,
  Clock,
  Eye,
  MapPin,
  MessageSquare,
  Package,
  Pencil,
  ScrollText,
  Send,
  Trash2,
  Undo2,
  Users,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  Breadcrumbs,
  Button,
  ConfirmDialog,
  ErrorBlock,
  LoadingBlock,
} from '@/components/common/kit';
import { CommentsTab, SubmissionsTab } from '@/features/budget-planning';
import { useEventBudget } from '@/features/budget-planning/api/usePlanning';
import { frequencyLabel } from '@/features/budget-planning/utils/buildSetupPlan';
import { useSubmissions, useWithdraw } from '@/features/budget-review';
import { AdhocStatusBadge } from '@/features/adhoc/AdhocStatusBadge';
import { adhocApi, useAdhocEvents, useAdhocMutation } from '@/features/adhoc/api';
import { useAdhocOwner } from '@/features/adhoc/useAdhocOwner';
import { apiErrorMessage } from '@/utils/api-error';
import { formatVnd } from '@/utils/format';
import type { PlanEvent } from '@/types/planning';

type Tab = 'event' | 'submissions' | 'comments';
const PAGE_SIZE = 10;
const fmt = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
const hhmm = (t: string | null) => (t ? t.slice(0, 5) : null);

/** One ad-hoc request = one event: the event, its rounds sent to the Chairman, the change requests. */
export default function AdhocRequestPage() {
  const { requestId = '' } = useParams();
  const navigate = useNavigate();
  const { owner, request, isLoading } = useAdhocOwner(requestId);
  const r = request.data;
  const [tab, setTab] = useState<Tab>('event');
  const [page, setPage] = useState(1);
  const rounds = useSubmissions({ adhocRequestId: requestId, page, limit: PAGE_SIZE }, Boolean(r));
  const changesRound = useSubmissions(
    { adhocRequestId: requestId, status: 'CHANGES_REQUESTED', page: 1, limit: 1 },
    Boolean(r),
  );
  const latestRound = useSubmissions({ adhocRequestId: requestId, page: 1, limit: 1 }, Boolean(r));
  const focus = changesRound.data?.rows[0] ?? latestRound.data?.rows[0];
  const events = useAdhocEvents(r ? [r.id] : []);
  const event = events.data?.rows[0];
  const withdraw = useWithdraw();
  const [dialog, setDialog] = useState<'submit' | 'delete' | null>(null);

  if (isLoading) return <LoadingBlock label="Loading ad-hoc event…" />;
  if (!r) return <ErrorBlock message="This ad-hoc event does not exist or you cannot see it." />;

  const pendingRound =
    latestRound.data?.rows[0]?.status === 'PENDING' ? latestRound.data.rows[0] : null;
  const tabs: Array<{ key: Tab; label: string; icon: React.ReactNode; count: number | null }> = [
    { key: 'event', label: 'Event', icon: <CalendarDays size={15} />, count: null },
    {
      key: 'submissions',
      label: 'Submission List',
      icon: <ScrollText size={15} />,
      count: rounds.data?.pagination.total ?? null,
    },
    { key: 'comments', label: 'Comment', icon: <MessageSquare size={15} />, count: null },
  ];
  const onWithdraw = (sid: string) =>
    withdraw.mutate(sid, {
      onSuccess: () => toast.success('Withdrawn. You can edit the event again.'),
      onError: (e) => toast.error(apiErrorMessage(e)),
    });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <Breadcrumbs
            items={[
              { label: 'Budget Planning' },
              { label: 'Ad-hoc Plan', to: '/planning/adhoc' },
              { label: r.code },
            ]}
          />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <h1 className="text-[24px] font-bold text-text-primary">{r.title}</h1>
            <AdhocStatusBadge status={r.status} />
          </div>
          <p className="mt-1 text-[12px] text-text-muted">
            <span className="font-mono">{r.code}</span> · FY{owner.fiscalYear?.year ?? ''}
            {r.approvedTotal !== null && <> · Approved {formatVnd(r.approvedTotal)} ₫</>}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {owner.canEdit && !r.latestSubmissionId && (
            <Button variant="outline" onClick={() => setDialog('delete')}>
              <Trash2 size={14} /> Delete
            </Button>
          )}
          {pendingRound && owner.isClubMember && (
            <Button
              variant="outline"
              disabled={withdraw.isPending}
              onClick={() => onWithdraw(pendingRound.id)}
            >
              <Undo2 size={14} /> Withdraw
            </Button>
          )}
          {event && (
            <Button variant="outline" onClick={() => navigate(owner.editPath(event.id))}>
              {owner.canEdit ? <Pencil size={14} /> : <Eye size={14} />}{' '}
              {owner.canEdit ? 'Edit event' : 'View event'}
            </Button>
          )}
          {owner.canEdit && (
            <Button disabled={!event} onClick={() => setDialog('submit')}>
              <Send size={14} />{' '}
              {r.status === 'CHANGES_REQUESTED' ? 'Send fixes to Chairman' : 'Submit to Chairman'}
            </Button>
          )}
        </div>
      </div>

      {r.status === 'APPROVED' && (
        <div className="rounded-lg border border-[#9AE6B4] bg-[#F0FFF4] px-4 py-3 text-[13px] text-[#276749]">
          Approved: the event is scheduled and runs from the{' '}
          <Link to="/events" className="font-semibold underline">
            Events
          </Link>{' '}
          page. It cannot be changed or sent again.
        </div>
      )}
      {r.status === 'CHANGES_REQUESTED' && (
        <div className="rounded-lg border border-[#FBD38D] bg-[#FFFAF0] px-4 py-3 text-[13px] text-[#7B341E]">
          The Chairman asked for changes: see the <b>Comment</b> tab, fix the event, then send the
          fixes.
        </div>
      )}
      {r.status === 'REJECTED' && focus?.decisionNote && (
        <div className="rounded-lg border border-[#FEB2B2] bg-[#FFF5F5] px-4 py-3 text-[13px] text-[#9B2C2C]">
          <b>Rejected by the Chairman:</b> {focus.decisionNote}
        </div>
      )}

      <div className="rounded-lg border border-[#EDF2F7] bg-white px-4 shadow-sm">
        <div className="flex items-center gap-6">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={cn(
                '-mb-px flex items-center gap-2 border-b-2 py-3 text-[13px] font-bold transition-colors',
                tab === t.key
                  ? 'border-[#103633] text-[#103633]'
                  : 'border-transparent text-text-muted hover:text-text-primary',
              )}
            >
              {t.icon}
              {t.label}
              {t.count !== null && (
                <span className="rounded-full bg-[#EDF2F7] px-1.5 text-[10px] font-bold text-text-muted">
                  {t.count}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {tab === 'event' &&
        (events.isLoading ? (
          <LoadingBlock />
        ) : event ? (
          <EventCard event={event} />
        ) : (
          <ErrorBlock message="The event of this request could not be found." />
        ))}
      {tab === 'submissions' &&
        (rounds.isLoading ? (
          <LoadingBlock />
        ) : (
          <SubmissionsTab
            rows={rounds.data?.rows ?? []}
            pagination={rounds.data?.pagination}
            onPageChange={setPage}
            openPath={(sid) => `/planning/adhoc/${r.id}/rounds/${sid}`}
            withdrawing={withdraw.isPending}
            onWithdraw={onWithdraw}
          />
        ))}
      {tab === 'comments' && (
        <CommentsTab
          submission={focus}
          writable={Boolean(
            focus &&
            focus.id === r.latestSubmissionId &&
            focus.status === 'CHANGES_REQUESTED' &&
            owner.isClubMember,
          )}
        />
      )}

      {dialog === 'submit' && (
        <SubmitDialog
          requestId={r.id}
          resubmit={r.status === 'CHANGES_REQUESTED'}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === 'delete' && (
        <DeleteDialog
          requestId={r.id}
          title={r.title}
          onClose={() => setDialog(null)}
          onDeleted={() => navigate('/planning/adhoc', { replace: true })}
        />
      )}
    </div>
  );
}

// ─── the event ───────────────────────────────────────────────────────────────

function EventCard({ event }: { event: PlanEvent }) {
  const budget = useEventBudget(event.id);
  const start = hhmm(event.startTime);
  const end = hhmm(event.endTime);
  return (
    <div className="rounded-lg border border-[#EDF2F7] bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-[17px] font-bold text-text-primary">{event.title}</h2>
          {event.description && (
            <p className="mt-1 text-[13px] text-text-secondary">{event.description}</p>
          )}
        </div>
        <div className="text-right">
          <p className="text-[10px] font-bold tracking-wider text-text-muted uppercase">Budget</p>
          <p className="text-[20px] font-bold text-text-primary tabular-nums">
            {budget.data ? `${formatVnd(budget.data.total)} ₫` : '…'}
          </p>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Fact icon={<CalendarDays size={14} />} label="Schedule">
          {frequencyLabel(event.frequency, event.recurrenceRule)}
          <span className="block text-[12px] font-normal text-text-muted">
            {fmt(event.startDate)}
            {event.endDate !== event.startDate && ` – ${fmt(event.endDate)}`}
          </span>
        </Fact>
        <Fact icon={<Clock size={14} />} label="Time">
          {start ? `${start} – ${end ?? '—'}` : 'All day'}
        </Fact>
        <Fact icon={<MapPin size={14} />} label="Location">
          {event.location ?? '—'}
        </Fact>
        <Fact icon={<Users size={14} />} label="Participants">
          {event.expectedParticipants}
          <span className="block text-[12px] font-normal text-text-muted">
            <Package size={11} className="mr-1 inline" />
            {budget.data
              ? `${budget.data.items.length} budget item${budget.data.items.length === 1 ? '' : 's'}`
              : '…'}
          </span>
        </Fact>
      </div>
    </div>
  );
}

function Fact({
  icon,
  label,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-md border border-[#EDF2F7] bg-[#FAFCFC] px-3 py-2.5">
      <p className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-text-muted uppercase">
        {icon} {label}
      </p>
      <p className="mt-1 text-[13px] font-semibold text-text-primary">{children}</p>
    </div>
  );
}

// ─── dialogs ─────────────────────────────────────────────────────────────────

function SubmitDialog({
  requestId,
  resubmit,
  onClose,
}: {
  requestId: string;
  resubmit: boolean;
  onClose: () => void;
}) {
  const submit = useAdhocMutation((note: string) => adhocApi.submit(requestId, note));
  const [errors, setErrors] = useState<string[]>([]);
  return (
    <ConfirmDialog
      title={resubmit ? 'Send fixes to the Chairman' : 'Submit to the Chairman'}
      message={
        <>
          <p>
            The event is locked while the Chairman reviews it. Once approved it is scheduled right
            away and cannot be changed.
          </p>
          {errors.length > 0 && (
            <ul className="mt-3 list-disc rounded-md border border-[#FEB2B2] bg-[#FFF5F5] py-2 pr-3 pl-6 text-[12px] text-[#9B2C2C]">
              {errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          )}
        </>
      }
      requireNote="optional"
      notePlaceholder={resubmit ? 'What did you fix?' : 'Why is this event needed?'}
      confirmLabel={resubmit ? 'Send fixes' : 'Submit'}
      busy={submit.isPending}
      onCancel={onClose}
      onConfirm={(note) =>
        submit.mutate(note, {
          onSuccess: () => {
            toast.success('Sent to the Chairman');
            onClose();
          },
          onError: (e) => {
            const list = (e as { response?: { data?: { errors?: string[] } } }).response?.data
              ?.errors;
            if (Array.isArray(list) && list.length) setErrors(list.map(String));
            toast.error(apiErrorMessage(e));
          },
        })
      }
    />
  );
}

function DeleteDialog({
  requestId,
  title,
  onClose,
  onDeleted,
}: {
  requestId: string;
  title: string;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const remove = useAdhocMutation(() => adhocApi.remove(requestId));
  return (
    <ConfirmDialog
      title="Delete ad-hoc event"
      message={<>Delete “{title}” with its dates and budget? This cannot be undone.</>}
      confirmLabel="Delete"
      danger
      busy={remove.isPending}
      onCancel={onClose}
      onConfirm={() =>
        remove.mutate(undefined, {
          onSuccess: () => {
            toast.success('Ad-hoc event deleted');
            onDeleted();
          },
          onError: (e) => toast.error(apiErrorMessage(e)),
        })
      }
    />
  );
}
