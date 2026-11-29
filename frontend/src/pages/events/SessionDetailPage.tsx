import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import {
  ArrowLeft,
  Ban,
  CalendarDays,
  Clock,
  ListChecks,
  MapPin,
  MessagesSquare,
  Undo2,
  Users,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { apiErrorMessage } from '@/utils/api-error';
import { useRole } from '@/features/auth';
import {
  Button,
  ConfirmDialog,
  ErrorBlock,
  LoadingBlock,
  Pill,
  type PillTone,
} from '@/components/common/kit';
import { frequencyLabel } from '@/features/budget-planning/utils/buildSetupPlan';
import {
  useClubMembers,
  useEventOperations,
  useOperationClubs,
  type SessionState,
} from '@/features/event-operation/api';
import {
  useCancellations,
  useDecideCancellation,
  useRequestCancellation,
  useUserNames,
  useWithdrawCancellation,
} from '@/features/event-operation/workspace-api';
import { Avatars, TasksTab } from '@/features/event-operation/TasksTab';
import { AgendaTab } from '@/features/event-operation/AgendaTab';
import { ThreadsTab } from '@/features/event-operation/ThreadsTab';
import { CancelSessionButton } from '@/features/event-operation/CancelSessionButton';
import { CANCEL_CLOSED_HINT, cancelWindowClosed } from '@/features/event-operation/cancel-cutoff';

const STATE: Record<SessionState, { label: string; tone: PillTone }> = {
  UPCOMING: { label: 'Upcoming', tone: 'blue' },
  ONGOING: { label: 'On-going', tone: 'amber' },
  COMPLETED: { label: 'Completed', tone: 'green' },
  CANCELLED: { label: 'Cancelled', tone: 'gray' },
};
const hhmm = (t: string | null) => (t ? t.slice(0, 5) : '—');
const eventCode = (title: string) =>
  title
    .split(/\s+/)
    .filter((w) => /^[A-Za-z]/.test(w))
    .map((w) => w[0])
    .slice(0, 3)
    .join('')
    .toUpperCase();

type Tab = 'tasks' | 'agenda' | 'threads';

export default function SessionDetailPage() {
  const { sessionId = '' } = useParams();
  const navigate = useNavigate();
  const { user, isReviewer, isClubOwner } = useRole();
  const board = useEventOperations({ occurrenceId: sessionId });
  const event = board.data?.events[0];
  const session = board.data?.sessions[0];
  const members = useClubMembers(event?.clubId ?? null);
  const clubs = useOperationClubs(true);
  const [tab, setTab] = useState<Tab>('tasks');

  const back = () => (window.history.length > 1 ? navigate(-1) : navigate('/events'));

  if (board.isLoading) return <LoadingBlock label="Loading session…" />;
  if (board.isError)
    return (
      <ErrorBlock message="The session could not be loaded." onRetry={() => board.refetch()} />
    );
  if (!event || !session)
    return (
      <div className="flex flex-col items-start gap-3">
        <Button variant="outline" onClick={() => navigate('/events')}>
          <ArrowLeft size={14} /> Back
        </Button>
        <ErrorBlock message="This session does not exist or you cannot see it." />
      </div>
    );

  const total =
    event.counts.UPCOMING + event.counts.ONGOING + event.counts.COMPLETED + event.counts.CANCELLED;
  const clubName = clubs.data?.find((c) => c.id === event.clubId)?.name ?? 'Club';
  const isMember = Boolean(user?.clubId && user.clubId === event.clubId);
  const start = session.startTime ?? event.startTime;
  const end = session.endTime ?? event.endTime;
  const date = new Date(`${session.occurrenceDate}T00:00:00`).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const tabs: Array<{ id: Tab; label: string; icon: React.ReactNode }> = [
    { id: 'tasks', label: 'Milestones & Tasks', icon: <ListChecks size={15} /> },
    { id: 'agenda', label: 'Agenda & Run-sheet', icon: <Clock size={15} /> },
    { id: 'threads', label: 'Session Discussion & Thread', icon: <MessagesSquare size={15} /> },
  ];

  return (
    <div className="flex flex-col gap-4">
      {/* Header: session on the left, actions top right */}
      <div className="flex items-start justify-between gap-4 rounded-lg border border-[#EDF2F7] bg-white px-5 py-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded bg-[#103633] px-1.5 py-0.5 font-mono text-[11px] font-bold text-white">
              #{eventCode(event.title)}-{session.sequenceNo}
            </span>
            {session.pendingCancellation ? (
              <span className="rounded border border-[#F6AD55] bg-[#FFFAF0] px-2 py-0.5 text-[10px] font-bold tracking-wider text-[#C05621] uppercase">
                Cancellation pending
              </span>
            ) : (
              <Pill tone={STATE[session.state].tone}>{STATE[session.state].label}</Pill>
            )}
          </div>
          <h1
            className={cn(
              'mt-2 text-[22px] font-bold text-text-primary',
              session.state === 'CANCELLED' && 'text-text-muted line-through',
            )}
          >
            {event.title} #{session.sequenceNo}
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-text-secondary">
            <span className="flex items-center gap-1">
              <CalendarDays size={13} /> {date}
            </span>
            <span className="flex items-center gap-1 font-mono">
              <Clock size={13} /> {hhmm(start)} – {hhmm(end)} ICT
            </span>
            {event.location && (
              <span className="flex items-center gap-1">
                <MapPin size={13} /> {event.location}
              </span>
            )}
            <span className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-[#103633]" /> {clubName}
            </span>
            <span>
              {frequencyLabel(event.frequency, event.recurrenceRule)} · Session {session.sequenceNo}{' '}
              of {total}
            </span>
            <span className="flex items-center gap-1.5">
              <Users size={13} />
              <Avatars
                ids={event.team.map((t) => t.userId)}
                nameOf={new Map((members.data ?? []).map((m) => [m.id, m.name]))}
              />
            </span>
          </p>
          {session.state === 'CANCELLED' && session.note && (
            <p className="mt-2 text-[12px] text-text-muted">
              <b>Cancelled:</b> {session.note}
            </p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {!session.pendingCancellation && isReviewer && <CancelSessionButton session={session} event={event} />}
          <CancellationActions
            sessionId={session.id}
            canRequest={isClubOwner && isMember && (session.state === 'UPCOMING' || session.state === 'ONGOING')}
            windowClosed={cancelWindowClosed(session, event)}
            canWithdraw={isClubOwner && isMember}
            canDecide={isReviewer}
          />
          <Button variant="outline" onClick={back}>
            <ArrowLeft size={14} /> Back
          </Button>
        </div>
      </div>

      <CancellationBanner sessionId={session.id} />

      {/* Tabs */}
      <div className="flex gap-1 rounded-lg border border-[#EDF2F7] bg-white p-1.5">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={cn(
              'flex items-center gap-2 rounded-md px-4 py-2.5 text-[13px] font-semibold transition-colors',
              tab === t.id
                ? 'bg-[#103633] text-white'
                : 'text-text-secondary hover:bg-[#F7FAFA] hover:text-text-primary',
            )}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {tab === 'tasks' && (
        <TasksTab
          sessionId={session.id}
          members={members.data ?? []}
          canEdit={isMember}
          meId={user?.id}
        />
      )}
      {tab === 'agenda' && <AgendaTab eventId={event.id} session={session} />}
      {tab === 'threads' && <ThreadsTab sessionId={session.id} meId={user?.id} />}
    </div>
  );
}

/** Request / withdraw (club owner) or approve / reject (Chairman / FC) a cancellation. */
function CancellationActions({
  sessionId,
  canRequest,
  canWithdraw,
  canDecide,
  windowClosed,
}: {
  sessionId: string;
  canRequest: boolean;
  canWithdraw: boolean;
  canDecide: boolean;
  /** less than 12 hours before the start: no cancelling any more */
  windowClosed: boolean;
}) {
  const requests = useCancellations(sessionId);
  const request = useRequestCancellation(sessionId);
  const withdraw = useWithdrawCancellation(sessionId);
  const decide = useDecideCancellation(sessionId);
  const [dialog, setDialog] = useState<'request' | 'approve' | 'reject' | null>(null);
  const pending = requests.data?.find((r) => r.status === 'PENDING');
  const onError = (e: unknown) => toast.error(apiErrorMessage(e));

  return (
    <>
      {pending && canWithdraw && (
        <Button
          variant="outline"
          disabled={withdraw.isPending}
          onClick={() =>
            withdraw.mutate(pending.id, {
              onSuccess: () => toast.success('Cancellation request withdrawn'),
              onError,
            })
          }
        >
          <Undo2 size={14} /> Withdraw request
        </Button>
      )}
      {pending && canDecide && (
        <>
          <Button variant="outline" onClick={() => setDialog('reject')}>
            Keep session
          </Button>
          <Button
            variant="danger"
            disabled={windowClosed}
            title={windowClosed ? CANCEL_CLOSED_HINT : undefined}
            onClick={() => setDialog('approve')}
          >
            <Ban size={14} /> Approve cancellation
          </Button>
        </>
      )}
      {!pending && canRequest && (
        <Button
          variant="danger"
          onClick={() => setDialog('request')}
          disabled={requests.isLoading || windowClosed}
          title={windowClosed ? CANCEL_CLOSED_HINT : undefined}
        >
          <Ban size={14} /> Request cancellation
        </Button>
      )}

      {dialog === 'request' && (
        <ConfirmDialog
          title="Request cancellation"
          message="The Chairman or FC decides. The session stays scheduled until then."
          requireNote="required"
          notePlaceholder="Why should this session be cancelled?"
          confirmLabel="Send request"
          danger
          busy={request.isPending}
          onCancel={() => setDialog(null)}
          onConfirm={(reason) =>
            request.mutate(reason, {
              onSuccess: () => {
                toast.success('Cancellation requested');
                setDialog(null);
              },
              onError,
            })
          }
        />
      )}
      {(dialog === 'approve' || dialog === 'reject') && pending && (
        <ConfirmDialog
          title={dialog === 'approve' ? 'Approve cancellation' : 'Keep the session'}
          message={
            <>
              <p>
                Reason given: <i>“{pending.reason}”</i>
              </p>
              <p className="mt-2">
                {dialog === 'approve'
                  ? 'The session becomes Cancelled and its budget is no longer counted.'
                  : 'The request is rejected; the session stays scheduled.'}
              </p>
            </>
          }
          requireNote={dialog === 'reject' ? 'required' : 'optional'}
          notePlaceholder={
            dialog === 'reject' ? 'Tell the club why it goes ahead' : 'Note (optional)'
          }
          confirmLabel={dialog === 'approve' ? 'Cancel session' : 'Reject request'}
          danger={dialog === 'approve'}
          busy={decide.isPending}
          onCancel={() => setDialog(null)}
          onConfirm={(note) =>
            decide.mutate(
              {
                id: pending.id,
                status: dialog === 'approve' ? 'APPROVED' : 'REJECTED',
                decisionNote: note,
              },
              {
                onSuccess: () => {
                  toast.success(dialog === 'approve' ? 'Session cancelled' : 'Request rejected');
                  setDialog(null);
                },
                onError,
              },
            )
          }
        />
      )}
    </>
  );
}

/** A cancellation request waiting for the board, under the header. */
function CancellationBanner({ sessionId }: { sessionId: string }) {
  const requests = useCancellations(sessionId);
  const pending = requests.data?.find((r) => r.status === 'PENDING');
  const names = useUserNames([pending?.requestedBy]);
  if (!pending) return null;
  return (
    <div className="rounded-lg border border-[#FBD38D] bg-[#FFFAF0] px-4 py-3 text-[13px] text-[#7B341E]">
      <b>Cancellation requested</b> by {names.get(pending.requestedBy ?? '') ?? '…'}: “{pending.reason}”. Waiting
      for the Chairman / FC.
    </div>
  );
}
