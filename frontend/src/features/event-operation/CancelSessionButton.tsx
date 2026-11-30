import { useState } from 'react';
import { toast } from 'sonner';
import { Ban } from 'lucide-react';
import { useRole } from '@/features/auth';
import { Button, ConfirmDialog } from '@/components/common/kit';
import { apiErrorMessage } from '@/utils/api-error';
import type { OperationEvent, OperationSession } from './api';
import { CANCEL_CLOSED_HINT, cancelWindowClosed } from './cancel-cutoff';
import { useCancelSession } from './workspace-api';

const hhmm = (t: string | null) => (t ? t.slice(0, 5) : null);

/**
 * Calling off a session right away (no request): only the club owner of the event's club
 * (the Chairman / FC only view and talk in the threads). Shown while the session has not
 * finished; disabled once it starts in less than 12 hours.
 */
export function CancelSessionButton({
  session,
  event,
}: {
  session: OperationSession;
  event: OperationEvent;
}) {
  const { isClubOwner, clubId } = useRole();
  const cancel = useCancelSession(session.id);
  const [open, setOpen] = useState(false);

  const notFinished = session.state === 'UPCOMING' || session.state === 'ONGOING';
  const allowed = isClubOwner && clubId === event.clubId;
  if (!notFinished || !allowed) return null;
  const closed = cancelWindowClosed(session, event);

  const start = hhmm(session.startTime ?? event.startTime);
  const end = hhmm(session.endTime ?? event.endTime);
  const when = `${new Date(`${session.occurrenceDate}T00:00:00`).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })}${start ? `, ${start}${end ? ` – ${end}` : ''}` : ''}`;

  return (
    <>
      <Button
        variant="danger"
        disabled={closed}
        title={closed ? CANCEL_CLOSED_HINT : undefined}
        onClick={() => setOpen(true)}
      >
        <Ban size={14} /> Cancel session
      </Button>
      {open && (
        <ConfirmDialog
          title="Cancel this session?"
          message={
            <div className="flex flex-col gap-2">
              <p>
                <b className="text-text-primary">
                  {event.title} #{session.sequenceNo}
                </b>
                <br />
                {when}
              </p>
              <p>
                The session becomes <b>Cancelled</b> for everyone and its budget is no longer
                counted. <b>This cannot be undone.</b>
              </p>
            </div>
          }
          requireNote="required"
          notePlaceholder="Reason (shown to the club and the board)"
          confirmLabel="Cancel session"
          danger
          busy={cancel.isPending}
          onCancel={() => setOpen(false)}
          onConfirm={(note) =>
            cancel.mutate(note, {
              onSuccess: () => {
                toast.success('Session cancelled');
                setOpen(false);
              },
              onError: (e) => toast.error(apiErrorMessage(e)),
            })
          }
        />
      )}
    </>
  );
}
