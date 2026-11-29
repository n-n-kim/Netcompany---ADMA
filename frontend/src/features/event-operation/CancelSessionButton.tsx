import { useState } from 'react';
import { toast } from 'sonner';
import { Ban } from 'lucide-react';
import { useRole } from '@/features/auth';
import { Button, ConfirmDialog } from '@/components/common/kit';
import { apiErrorMessage } from '@/utils/api-error';
import type { OperationEvent, OperationSession } from './api';
import { CANCEL_CLOSED_HINT, cancelWindowClosed } from './cancel-cutoff';
import { useCancelSession, useRequestCancellation } from './workspace-api';

const hhmm = (t: string | null) => (t ? t.slice(0, 5) : null);

/**
 * Calling off an upcoming session:
 * Chairman / FC cancel it directly; the club owner asks the board (cancellation request).
 * Renders nothing when neither applies (past, already cancelled, request waiting, other club).
 */
export function CancelSessionButton({
  session,
  event,
}: {
  session: OperationSession;
  event: OperationEvent;
}) {
  const { isReviewer, isClubOwner, clubId } = useRole();
  const cancel = useCancelSession(session.id);
  const request = useRequestCancellation(session.id);
  const [open, setOpen] = useState(false);

  // shown while the session has not finished; disabled once it is less than 12 hours away
  const open_ = session.state === 'UPCOMING' || session.state === 'ONGOING';
  const closed = cancelWindowClosed(session, event);
  const direct = isReviewer && open_;
  const ask = isClubOwner && clubId === event.clubId && open_ && !session.pendingCancellation;
  if (!direct && !ask) return null;

  const start = hhmm(session.startTime ?? event.startTime);
  const end = hhmm(session.endTime ?? event.endTime);
  const when = `${new Date(`${session.occurrenceDate}T00:00:00`).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })}${start ? `, ${start}${end ? ` – ${end}` : ''}` : ''}`;
  const busy = cancel.isPending || request.isPending;
  const onError = (e: unknown) => toast.error(apiErrorMessage(e));

  return (
    <>
      <Button
        variant="danger"
        disabled={closed}
        title={closed ? CANCEL_CLOSED_HINT : undefined}
        onClick={() => setOpen(true)}
      >
        <Ban size={14} /> {direct ? 'Cancel session' : 'Request cancellation'}
      </Button>
      {open && (
        <ConfirmDialog
          title={direct ? 'Cancel this session?' : 'Ask to cancel this session?'}
          message={
            <div className="flex flex-col gap-2">
              <p>
                <b className="text-text-primary">
                  {event.title} #{session.sequenceNo}
                </b>
                <br />
                {when}
              </p>
              {direct ? (
                <p>
                  The session becomes <b>Cancelled</b> for everyone and its budget is no longer
                  counted. <b>This cannot be undone.</b>
                </p>
              ) : (
                <p>The Chairman or FC decides. The session stays scheduled until then.</p>
              )}
            </div>
          }
          requireNote="required"
          notePlaceholder="Reason (shown to the club and the board)"
          confirmLabel={direct ? 'Cancel session' : 'Send request'}
          danger
          busy={busy}
          onCancel={() => setOpen(false)}
          onConfirm={(note) =>
            direct
              ? cancel.mutate(note, {
                  onSuccess: () => {
                    toast.success('Session cancelled');
                    setOpen(false);
                  },
                  onError,
                })
              : request.mutate(note, {
                  onSuccess: () => {
                    toast.success('Cancellation requested');
                    setOpen(false);
                  },
                  onError,
                })
          }
        />
      )}
    </>
  );
}
