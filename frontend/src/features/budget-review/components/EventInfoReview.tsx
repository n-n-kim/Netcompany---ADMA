import { useState } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { ArrowRight, Check, CheckCircle2, RotateCcw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { FIELD_LABELS } from '@/types/planning';
import { useReviewPlan } from '../hooks/useReviewPlans';
import { eventStats, sectionKey, SECTION_KEYS } from '../utils/review';
import type { EventSectionKey, FieldRequest, ReviewDecision, ReviewEvent } from '../types';
import { DecisionBadge, RequestableField, RequestChangeDialog } from './ReviewParts';
import { EventReviewHeader } from './EventReviewHeader';
import { reviewBase } from '../utils/review';

const SECTION_TITLE: Record<EventSectionKey, string> = {
  basic: 'Basic Info',
  recurrence: 'Recurrence & Rules',
  agenda: 'Agenda & Timeline',
  contributors: 'Contributors Team',
  vendors: 'Vendors & Suppliers',
};

/** Hover-to-request on one field (`title`, `startDate`…) or one record (`agendaItems:<id>`…) of the event. */
interface FieldCtl {
  canRequest: boolean;
  request: (field: string) => FieldRequest | undefined;
  changed: (field: string) => boolean;
  ask: (field: string, subject: string) => void;
  undo: (reviewItemId: string) => void;
}

function F({
  ctl,
  field,
  label,
  subject,
  children,
  mono,
  className,
}: {
  ctl: FieldCtl;
  field: string;
  label: string;
  /** what the request dialog names (defaults to the label) */
  subject?: string;
  children: React.ReactNode;
  mono?: boolean;
  className?: string;
}) {
  return (
    <RequestableField
      label={label}
      mono={mono}
      className={className}
      request={ctl.request(field)}
      changed={ctl.changed(field)}
      canRequest={ctl.canRequest}
      onRequest={() => ctl.ask(field, subject ?? label)}
      onUndo={ctl.undo}
    >
      {children}
    </RequestableField>
  );
}

function SectionBody({ section, event, ctl }: { section: EventSectionKey; event: ReviewEvent; ctl: FieldCtl }) {
  if (section === 'basic') {
    return (
      <div className="grid grid-cols-2 gap-3">
        <F ctl={ctl} field="title" label="Event title" className="col-span-2">
          {event.title}
        </F>
        <F ctl={ctl} field="description" label="Description" className="col-span-2">
          <span className="font-normal text-[#4A5568]">{event.description || '—'}</span>
        </F>
        <F ctl={ctl} field="location" label="Location & address" className="col-span-2">
          {event.location}
        </F>
        <F ctl={ctl} field="expectedParticipants" label="Expected participants" className="col-span-2">
          <span className="font-mono">{event.expectedParticipants} participants</span>
        </F>
      </div>
    );
  }

  if (section === 'recurrence') {
    return (
      <div className="grid grid-cols-2 gap-3">
        <F ctl={ctl} field="schedule" label="Recurrence rule" className="col-span-2">
          <span className="block">
            {event.frequencyLabel} · <span className="font-mono">{event.timeSlot}</span>
          </span>
          <span className="block text-[12px] font-normal text-text-muted mt-0.5">
            {event.sessionCount} {event.sessionCount === 1 ? 'session' : 'sessions'}
          </span>
          <span className="mt-2 block rounded border border-[#E2E8F0] bg-white px-3 py-2 font-mono text-[12px] font-normal text-text-primary break-all">
            {event.rrule}
          </span>
        </F>
        <F ctl={ctl} field="startDate" label="Start date" mono>
          {event.startDate}
        </F>
        <F ctl={ctl} field="endDate" label="End date" mono>
          {event.endDate}
        </F>
      </div>
    );
  }

  if (section === 'agenda') {
    return (
      <div className="flex flex-col gap-2">
        {event.agenda.map((a) => (
          <F
            key={a.id}
            ctl={ctl}
            field={`agendaItems:${a.id}`}
            label={a.start ? `${a.start} – ${a.end}` : 'No time'}
            subject={`Agenda item “${a.activity}”`}
          >
            <span className="block">{a.activity}</span>
            {a.description && <span className="block text-[12px] font-normal text-text-muted">{a.description}</span>}
          </F>
        ))}
        {event.agenda.length === 0 && <p className="text-[12px] text-text-muted">No agenda.</p>}
      </div>
    );
  }

  if (section === 'contributors') {
    return (
      <div className="grid grid-cols-2 gap-3">
        {event.contributors.map((c) => (
          <F key={c.id} ctl={ctl} field={`assignments:${c.id}`} label={c.role} subject={`Contributor ${c.name}`}>
            <span className="block text-[14px]">{c.name}</span>
            {c.responsibility && <span className="block text-[12px] font-normal text-text-muted mt-0.5">{c.responsibility}</span>}
          </F>
        ))}
        {event.contributors.length === 0 && <p className="text-[12px] text-text-muted">No contributor assigned.</p>}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-3">
      {event.vendors.map((v) => (
        <F key={v.id} ctl={ctl} field={`vendors:${v.id}`} label={v.items ? `${v.items} budget ${v.items === 1 ? 'item' : 'items'}` : 'Not used by an item yet'} subject={`Vendor ${v.name}`}>
          <span className="block text-[14px]">{v.name}</span>
          <span className="block text-[12px] font-normal text-text-muted mt-0.5">
            {[v.contactName, v.phone, v.email].filter(Boolean).join(' · ') || 'No contact'}
          </span>
        </F>
      ))}
      {event.vendors.length === 0 && <p className="text-[12px] text-text-muted">No vendor is chosen for this event.</p>}
    </div>
  );
}

const dotState = (d: ReviewDecision, active: boolean) =>
  d === 'CHANGE_REQUESTED' ? 'bg-[#E53E3E] text-white' : active ? 'bg-[#103633] text-white' : 'bg-[#2F855A] text-white';

/** Step 1 of an event review: the information sections. Hover a value or a record to request a change on it. */
export function EventInfoReview({ planId, eventId }: { planId: string; eventId: string }) {
  const navigate = useNavigate();
  const { entry, store, isLoading } = useReviewPlan(planId);
  const [active, setActive] = useState<EventSectionKey>('basic');
  const [asking, setAsking] = useState<{ field: string; subject: string } | null>(null);

  if (isLoading) return <p className="py-16 text-center text-[13px] text-text-muted">Loading…</p>;
  const plan = entry?.plan;
  const event = plan?.events.find((e) => e.id === eventId);
  if (!entry || !plan || !event) {
    return <p className="py-16 text-center text-[13px] text-text-muted">This event does not exist.</p>;
  }

  // An approved event is view only: the Chairman takes the approval back from the plan page.
  const approvedView = !entry.locked && eventStats(event).decision === 'APPROVED';
  const locked = entry.locked || approvedView;
  const decision = event.sections[active];
  const index = SECTION_KEYS.indexOf(active);
  const key = sectionKey(event.id, active);
  const infoApproved = SECTION_KEYS.every((k) => event.sections[k] === 'APPROVED');
  const budgetUrl = `${reviewBase(plan)}/${plan.id}/events/${event.id}/budget`;

  const changedFields = event.changedFields ?? [];
  const ctl: FieldCtl = {
    canRequest: !locked,
    request: (field) => event.requests.find((r) => r.field === field),
    changed: (field) =>
      changedFields.includes(field) ||
      (field === 'schedule' && changedFields.some((f) => ['frequency', 'recurrenceRule', 'occurrences', 'startTime', 'endTime'].includes(f))) ||
      (field.startsWith('agendaItems:') && changedFields.includes('agendaItems')) ||
      (field.startsWith('assignments:') && changedFields.includes('assignments')),
    ask: (field, subject) => setAsking({ field, subject }),
    undo: store.undoRequest,
  };

  return (
    <div className="flex flex-col gap-4 min-h-full">
      <EventReviewHeader plan={plan} event={event} step={1} />
      {approvedView && (
        <div className="flex items-center gap-2 rounded-md border border-[#9AE6B4] bg-[#F0FFF4] px-4 py-2.5 text-[12px] text-[#276749]">
          <CheckCircle2 size={14} /> This event is approved. It is view only; use Undo on the plan page to review it again.
        </div>
      )}

      {event.change && (
        <div className="rounded-md border border-[#90CDF4] bg-[#EBF8FF] px-4 py-2.5 text-[12px] text-[#2B6CB0]">
          {event.change === 'ADDED' ? 'New event in this round.' : `Changed since the last round: ${changedFields.map((f) => FIELD_LABELS[f] ?? f).join(', ')}.`}
        </div>
      )}

      <div className="grid grid-cols-[280px_1fr] gap-4 items-start">
        {/* Sections */}
        <div className="bg-white rounded-lg border border-[#EDF2F7] shadow-sm p-3 flex flex-col gap-1">
          {SECTION_KEYS.map((k, i) => (
            <button
              key={k}
              type="button"
              onClick={() => setActive(k)}
              className={cn(
                'flex items-center gap-3 rounded-md px-2.5 py-2.5 text-left border transition-colors',
                active === k ? 'bg-[#EEF5F4] border-[#A8CEC9]' : 'border-transparent hover:bg-[#F7FAFA]',
              )}
            >
              <span className={cn('size-6 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0', dotState(event.sections[k], active === k))}>
                {i + 1}
              </span>
              <span className="flex-1 text-[13px] font-semibold text-text-primary">{SECTION_TITLE[k]}</span>
              {event.sections[k] === 'CHANGE_REQUESTED' && <span className="size-2 rounded-full bg-[#E53E3E]" title="Change requested" />}
            </button>
          ))}
        </div>

        {/* Section */}
        <div className="bg-white rounded-lg border border-[#EDF2F7] shadow-sm overflow-hidden">
          <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#EDF2F7]">
            <div className="flex items-center gap-3">
              <span className="size-8 rounded-md bg-[#103633] text-white flex items-center justify-center text-[14px] font-bold">{index + 1}</span>
              <h2 className="text-[16px] font-bold text-text-primary">
                Section {index + 1}: {SECTION_TITLE[active]}
              </h2>
            </div>
            {decision !== 'PENDING' && <DecisionBadge decision={decision} />}
          </div>

          <div className="p-5">
            <SectionBody section={active} event={event} ctl={ctl} />
          </div>

          <div className="px-5 py-3 border-t border-[#EDF2F7] flex items-center justify-between gap-2 text-[12px]">
            <span>
              {index > 0 && (
                <button type="button" onClick={() => setActive(SECTION_KEYS[index - 1])} className="font-semibold text-[#103633] hover:underline">
                  ← {SECTION_TITLE[SECTION_KEYS[index - 1]]}
                </button>
              )}
            </span>
            {index < SECTION_KEYS.length - 1 && (
              <button type="button" onClick={() => setActive(SECTION_KEYS[index + 1])} className="font-semibold text-[#103633] hover:underline">
                Next: {SECTION_TITLE[SECTION_KEYS[index + 1]]} →
              </button>
            )}
          </div>
        </div>
      </div>

      <span className="flex-1" />
      {/* Footer: approve the event information, then continue to the budget items */}
      <div className="sticky bottom-0 -mx-6 -mb-6 z-20 bg-white border-t border-[#EDF2F7] px-6 py-3 flex items-center justify-between gap-3 shadow-[0_-2px_8px_rgba(16,54,51,0.06)]">
        <span className="flex items-center gap-2 text-[12px] text-text-muted">
          {!locked && (
            <>
              <span className={cn('size-2 rounded-full', infoApproved ? 'bg-[#38A169]' : event.requests.length ? 'bg-[#E53E3E]' : 'bg-[#D69E2E]')} />
              {infoApproved
                ? 'Event information approved.'
                : event.requests.length
                  ? `${event.requests.length} change request(s) on this event.`
                  : 'Hover a value to request a change, or approve the event information.'}
            </>
          )}
        </span>
        <span className="flex items-center gap-2">
          {!locked &&
            (infoApproved || event.requests.length > 0 ? (
              <button
                type="button"
                disabled={store.busy}
                onClick={() => store.decide(sectionKey(event.id, 'vendors'), 'PENDING')}
                className="flex items-center gap-1.5 px-4 py-2 text-[12px] font-semibold border border-[#E2E8F0] rounded-md hover:bg-[#F7FAFA]"
                title="Take back the approval and the change requests on this event"
              >
                <RotateCcw size={13} /> Undo all
              </button>
            ) : (
              <button
                type="button"
                disabled={store.busy}
                onClick={() => {
                  store.decide(key, 'APPROVED');
                  toast.success(`${event.title}: event information approved.`);
                }}
                className="flex items-center gap-1.5 px-4 py-2 text-[12px] font-bold text-[#103633] border border-[#103633] rounded-md hover:bg-[#EEF5F4] disabled:opacity-50"
              >
                <Check size={14} /> Approve
              </button>
            ))}
          <button
            type="button"
            onClick={() => navigate(budgetUrl)}
            className="flex items-center gap-1.5 px-5 py-2 text-[12px] font-bold text-white bg-[#2F855A] rounded-md hover:bg-[#276749]"
          >
            Continue <ArrowRight size={14} />
          </button>
        </span>
      </div>

      {asking && (
        <RequestChangeDialog
          subject={asking.subject}
          defaultField={asking.field}
          onCancel={() => setAsking(null)}
          onSubmit={(message) => {
            store.requestChange(key, message, asking.field);
            setAsking(null);
          }}
        />
      )}
    </div>
  );
}
