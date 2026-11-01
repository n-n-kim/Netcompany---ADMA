import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  EventComments,
  EventReviewHeader,
  EventReviewStepper,
  auditTrail,
  budgetCategories,
  mockEvents,
  primaryEventId,
} from '@/features/events';
import { formatVnd } from '@/utils/format';
import {
  Check,
  CheckCircle2,
  Clock3,
  FileCheck2,
  MessageSquare,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useState } from 'react';

type SignOffTab = 'DETAILS' | 'BUDGET' | 'DISCUSSION';
type Decision = 'APPROVE' | 'REJECT' | null;

export default function EventSignOffPage() {
  const [tab, setTab] = useState<SignOffTab>('DISCUSSION');
  const [decision, setDecision] = useState<Decision>(null);
  const [finalized, setFinalized] = useState<'APPROVED' | 'REJECTED' | null>(null);
  const event = mockEvents.find((item) => item.id === primaryEventId)!;
  const budgetItems = budgetCategories.flatMap((category) =>
    category.items.map((item) => ({ ...item, category: category.name })),
  );
  const totalBudget = budgetItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);

  const confirmDecision = () => {
    if (!decision) return;
    setFinalized(decision === 'APPROVE' ? 'APPROVED' : 'REJECTED');
    setDecision(null);
  };

  return (
    <div className="mx-auto flex max-w-[1450px] flex-col gap-5">
      <EventReviewHeader section="Final Sign-off & Audit Trail" />
      <EventReviewStepper currentStep={3} approvedItems={8} totalItems={8} />

      {finalized && (
        <div
          className={`flex items-center gap-3 rounded-lg border px-4 py-3 text-sm ${finalized === 'APPROVED' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-800'}`}
        >
          {finalized === 'APPROVED' ? (
            <CheckCircle2 className="size-5" />
          ) : (
            <XCircle className="size-5" />
          )}
          <span>
            The event has been marked <strong>{finalized}</strong> in this UI prototype. No API call
            was made.
          </span>
        </div>
      )}

      <div className="grid gap-3 rounded-lg border bg-white p-4 shadow-card sm:grid-cols-2 xl:grid-cols-5">
        <ReviewFact label="Plan" value="Annual Club Budget 2027" />
        <ReviewFact label="Plan ID" value={event.planId} mono />
        <ReviewFact label="Club" value={event.clubName} />
        <ReviewFact label="Fiscal year" value="FY 2027" />
        <ReviewFact label="Review round" value="Round 2 · Submitted" />
      </div>

      <div className="flex flex-wrap gap-5 border-b">
        <SignOffTabButton
          active={tab === 'DETAILS'}
          icon={<FileCheck2 />}
          label="Event details"
          onClick={() => setTab('DETAILS')}
        />
        <SignOffTabButton
          active={tab === 'BUDGET'}
          icon={<ShieldCheck />}
          label="Budget breakdown"
          count="8 items"
          onClick={() => setTab('BUDGET')}
        />
        <SignOffTabButton
          active={tab === 'DISCUSSION'}
          icon={<MessageSquare />}
          label="Discussion"
          onClick={() => setTab('DISCUSSION')}
        />
      </div>

      {tab === 'DISCUSSION' && <EventComments />}
      {tab === 'DETAILS' && (
        <section className="rounded-lg border bg-white p-5 shadow-card">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <ReviewFact label="Event" value={event.name} />
            <ReviewFact label="Schedule" value={event.eventDate} />
            <ReviewFact label="Location" value={event.location} />
            <ReviewFact label="Lead organizer" value={event.ownerName} />
            <ReviewFact label="Sessions" value={`${event.sessions} match sessions`} />
            <ReviewFact label="Participants" value="96 players" />
            <ReviewFact label="Information review" value="5 of 5 sections approved" />
            <ReviewFact label="Event status" value="Ready for final sign-off" />
          </div>
        </section>
      )}
      {tab === 'BUDGET' && (
        <section className="overflow-hidden rounded-lg border bg-white shadow-card">
          <div className="flex items-center justify-between border-b px-4 py-3">
            <h2 className="font-semibold">Approved budget items</h2>
            <p className="text-xs text-text-muted">
              Total:{' '}
              <span className="font-mono font-semibold text-text-primary">
                {formatVnd(totalBudget)} VND
              </span>
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-xs">
              <thead>
                <tr className="header-row">
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Budget item</th>
                  <th className="px-4 py-3 text-center">Quantity</th>
                  <th className="px-4 py-3 text-right">Approved amount</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {budgetItems.map((item) => (
                  <tr key={item.id} className="border-t">
                    <td className="px-4 py-3 text-text-muted">{item.category}</td>
                    <td className="px-4 py-3 font-semibold">{item.name}</td>
                    <td className="px-4 py-3 text-center font-mono">{item.quantity}</td>
                    <td className="cell-financial px-4 py-3">
                      {formatVnd(item.unitPrice * item.quantity)} VND
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[9px] font-bold text-emerald-700 uppercase">
                        Approved
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="overflow-hidden rounded-lg border bg-white shadow-card">
        <div className="flex items-center gap-2 border-b px-4 py-3">
          <Clock3 className="size-4 text-pine-700" />
          <h2 className="text-sm font-semibold">Audit trail</h2>
          <span className="ml-auto text-[10px] text-text-muted">
            Immutable after API integration
          </span>
        </div>
        <ol className="p-5">
          {auditTrail.map((entry, index) => (
            <li key={entry.id} className="relative flex gap-3 pb-6 last:pb-0">
              {index < auditTrail.length - 1 && (
                <span className="absolute top-8 left-[15px] h-[calc(100%-24px)] w-px bg-slate-200" />
              )}
              <span className="relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                <Check className="size-4" />
              </span>
              <div className="min-w-0 flex-1 rounded-lg border bg-slate-50/60 px-3 py-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-xs font-semibold">{entry.title}</p>
                  <span className="font-mono text-[9px] text-text-muted">{entry.id}</span>
                  <time className="ml-auto text-[10px] text-text-muted">{entry.createdAt}</time>
                </div>
                <p className="mt-1 text-[11px] text-text-secondary">{entry.actor}</p>
                <p className="mt-1 text-xs text-text-muted">{entry.detail}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-pine-300 bg-pine-50 px-5 py-4">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="size-5 text-pine-700" />
            <h2 className="font-semibold text-pine-900">Final chairman decision</h2>
          </div>
          <p className="mt-1 text-xs text-text-muted">
            Event information and all eight budget items are approved and ready for sign-off.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="destructive"
            disabled={Boolean(finalized)}
            onClick={() => setDecision('REJECT')}
          >
            <XCircle /> Reject event
          </Button>
          <Button disabled={Boolean(finalized)} onClick={() => setDecision('APPROVE')}>
            <CheckCircle2 /> Approve event
          </Button>
        </div>
      </section>

      <Dialog open={Boolean(decision)} onOpenChange={(open) => !open && setDecision(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {decision === 'APPROVE' ? 'Approve this event?' : 'Reject this event?'}
            </DialogTitle>
            <DialogDescription>
              {decision === 'APPROVE'
                ? 'The event will be ready for operation and expense tracking after the API is connected.'
                : 'The event will return to the Club Owner with the discussion history preserved.'}
            </DialogDescription>
          </DialogHeader>
          <div
            className={`rounded-lg border px-3 py-3 text-sm ${decision === 'APPROVE' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-800'}`}
          >
            UI prototype only. This action currently changes local page state.
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDecision(null)}>
              Cancel
            </Button>
            <Button
              variant={decision === 'REJECT' ? 'destructive' : 'default'}
              onClick={confirmDecision}
            >
              Confirm {decision === 'APPROVE' ? 'approval' : 'rejection'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ReviewFact({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div>
      <p className="text-[10px] font-semibold tracking-wide text-text-muted uppercase">{label}</p>
      <p className={`mt-1 text-sm font-semibold text-text-primary ${mono ? 'font-mono' : ''}`}>
        {value}
      </p>
    </div>
  );
}

function SignOffTabButton({
  active,
  icon,
  label,
  count,
  onClick,
}: {
  active: boolean;
  icon: React.ReactNode;
  label: string;
  count?: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-2 border-b-2 pb-3 text-xs font-semibold ${active ? 'border-pine-800 text-pine-800' : 'border-transparent text-text-muted hover:text-text-primary'}`}
    >
      <span className="[&_svg]:size-4">{icon}</span>
      {label}
      {count && <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9px]">{count}</span>}
    </button>
  );
}
