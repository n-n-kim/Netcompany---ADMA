import { useState } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { ArrowRight, Check, Pencil, RotateCcw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { FIELD_LABELS } from '@/types/planning';
import { useReviewPlan } from '../hooks/useReviewPlans';
import { eventStats, SECTION_FIELDS, sectionKey, SECTION_KEYS } from '../utils/review';
import type { EventSectionKey, FieldRequest, ReviewDecision, ReviewEvent } from '../types';
import { DecisionBadge, RequestableField, RequestChangeDialog } from './ReviewParts';
import { EventReviewHeader } from './EventReviewHeader';

const SECTION_META: Record<EventSectionKey, { title: string; hint: string }> = {
  basic: { title: 'Basic Info', hint: 'Title, location, pax & contact' },
  recurrence: { title: 'Recurrence & Rules', hint: 'Dates, RRULE & sessions' },
  agenda: { title: 'Agenda & Timeline', hint: 'Schedule & time slots' },
  contributors: { title: 'Contributors Team', hint: 'Staff assignment & roles' },
  vendors: { title: 'Vendors & Suppliers', hint: 'Suppliers used by the budget' },
};

const SECTION_SUB: Record<EventSectionKey, string> = {
  basic: 'Core entity credentials, venue, expected pax & contacts',
  recurrence: 'Automated recurrence syntax & generated sessions',
  agenda: 'Session timetable',
  contributors: 'Key staff assignments & operations governance',
  vendors: 'Suppliers the budget items of this event are bought from',
};

/** Hover-to-request props for one field of the event. */
interface FieldCtl {
  canRequest: boolean;
  request: (field: string) => FieldRequest | undefined;
  changed: (field: string) => boolean;
  ask: (field: string) => void;
  undo: (reviewItemId: string) => void;
}

function F({ ctl, field, label, children, mono, className }: { ctl: FieldCtl; field: string; label: string; children: React.ReactNode; mono?: boolean; className?: string }) {
  return (
    <RequestableField
      label={label}
      mono={mono}
      className={className}
      request={ctl.request(field)}
      changed={ctl.changed(field)}
      canRequest={ctl.canRequest}
      onRequest={() => ctl.ask(field)}
      onUndo={ctl.undo}
    >
      {children}
    </RequestableField>
  );
}

function Static({ label, children, mono }: { label: string; children: React.ReactNode; mono?: boolean }) {
  return (
    <div className="rounded-md border border-[#EDF2F7] bg-[#FAFCFC] px-3.5 py-3">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">{label}</p>
      <div className={cn('mt-1 text-[13px] font-semibold text-text-primary', mono && 'font-mono text-[#2F855A]')}>{children}</div>
    </div>
  );
}

const durationHours = (start: string, end: string) => {
  if (!start || !end) return 0;
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  return ((eh * 60 + em - (sh * 60 + sm) + 1440) % 1440) / 60;
};

function SectionBody({ section, event, ctl }: { section: EventSectionKey; event: ReviewEvent; ctl: FieldCtl }) {
  const dates = event.startDate === event.endDate ? event.startDate : `${event.startDate} → ${event.endDate}`;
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
        <F ctl={ctl} field="expectedParticipants" label="Expected attendance">
          <span className="font-mono">{event.expectedParticipants} participants</span>
        </F>
        <Static label="Event window" mono>
          {dates}
        </Static>
      </div>
    );
  }

  if (section === 'recurrence') {
    return (
      <div className="grid grid-cols-2 gap-3">
        <F ctl={ctl} field="schedule" label="Base frequency mode">
          {event.frequencyLabel}
        </F>
        <F ctl={ctl} field="startTime" label="Time slot">
          <span className="font-mono">{event.timeSlot}</span>
        </F>
        <Static label="Recurrence window">
          {dates} ({event.sessionCount} {event.sessionCount === 1 ? 'session' : 'sessions'})
        </Static>
        <Static label="RRULE syntax (iCalendar standard)">
          <span className="block rounded border border-[#E2E8F0] bg-white px-3 py-2 font-mono text-[12px] text-text-primary break-all">{event.rrule}</span>
        </Static>
      </div>
    );
  }

  if (section === 'agenda') {
    const total = event.agenda.reduce((h, a) => h + durationHours(a.start, a.end), 0);
    return (
      <F ctl={ctl} field="agendaItems" label="Timetable">
        <div className="flex items-center justify-end mb-2">
          <span className="rounded bg-[#EDF2F7] px-2 py-0.5 text-[10px] font-bold uppercase text-text-muted">{Math.round(total * 10) / 10} hours dedicated</span>
        </div>
        <div className="rounded-md border border-[#EDF2F7] overflow-hidden bg-white font-normal">
          <div className="grid grid-cols-[110px_1fr] gap-3 px-3 py-2 bg-[#F7FAFA] text-[10px] font-semibold uppercase tracking-wider text-text-muted">
            <span>Time slot</span>
            <span>Agenda item & description</span>
          </div>
          {event.agenda.map((a) => (
            <div key={a.id} className="grid grid-cols-[110px_1fr] gap-3 px-3 py-2.5 border-t border-[#F1F5F5] text-[12px]">
              <span className="font-mono font-semibold text-text-primary">{a.start ? `${a.start} – ${a.end}` : '—'}</span>
              <span>
                <span className="block font-semibold text-text-primary">{a.activity}</span>
                {a.description && <span className="text-text-muted">{a.description}</span>}
              </span>
            </div>
          ))}
          {event.agenda.length === 0 && <p className="px-3 py-4 text-[12px] text-text-muted">No agenda.</p>}
        </div>
      </F>
    );
  }

  if (section === 'contributors') {
    return (
      <F ctl={ctl} field="assignments" label="Team">
        <div className="grid grid-cols-2 gap-3 font-normal">
          {event.contributors.map((c) => (
            <div key={c.id} className="rounded-md border border-[#EDF2F7] bg-white px-3.5 py-3">
              <p className="text-[14px] font-bold text-text-primary">{c.name}</p>
              <p className="text-[12px] font-semibold text-[#2F855A]">{c.role}</p>
              {c.responsibility && <p className="text-[12px] text-text-muted mt-1">{c.responsibility}</p>}
            </div>
          ))}
          {event.contributors.length === 0 && <p className="text-[12px] text-text-muted">No contributor assigned.</p>}
        </div>
      </F>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-3">
      {event.vendors.map((v) => (
        <div key={v.id} className="rounded-md border border-[#EDF2F7] bg-[#FAFCFC] px-3.5 py-3">
          <p className="text-[14px] font-bold text-text-primary">{v.name}</p>
          <p className="text-[12px] text-text-muted">{[v.contactName, v.phone, v.email].filter(Boolean).join(' · ') || 'No contact'}</p>
          <p className="text-[11px] font-semibold text-[#2F855A] mt-1">
            {v.items} budget {v.items === 1 ? 'item' : 'items'}
          </p>
        </div>
      ))}
      {event.vendors.length === 0 && <p className="text-[12px] text-text-muted">No vendor is used by this event.</p>}
    </div>
  );
}

const dotState = (d: ReviewDecision) =>
  d === 'APPROVED' ? 'bg-[#2F855A] text-white' : d === 'CHANGE_REQUESTED' ? 'bg-[#E53E3E] text-white' : 'bg-[#103633] text-white';

/** Step 1 of an event review: the information sections. Hover a value to request a change on it. */
export function EventInfoReview({ planId, eventId }: { planId: string; eventId: string }) {
  const navigate = useNavigate();
  const { entry, store, isLoading } = useReviewPlan(planId);
  const [active, setActive] = useState<EventSectionKey>('basic');
  const [asking, setAsking] = useState<{ field: string | null; fields?: string[] } | null>(null);

  if (isLoading) return <p className="py-16 text-center text-[13px] text-text-muted">Loading…</p>;
  const plan = entry?.plan;
  const event = plan?.events.find((e) => e.id === eventId);
  if (!entry || !plan || !event) {
    return <p className="py-16 text-center text-[13px] text-text-muted">This event does not exist.</p>;
  }

  const locked = entry.locked;
  const stats = eventStats(event);
  const decision = event.sections[active];
  const index = SECTION_KEYS.indexOf(active);
  const totalUnits = 1 + stats.itemCount;
  const approvedUnits = (stats.infoDecision === 'APPROVED' ? 1 : 0) + stats.itemsApproved;
  const key = sectionKey(event.id, active);
  const infoApproved = SECTION_KEYS.every((k) => event.sections[k] === 'APPROVED');

  const ctl: FieldCtl = {
    canRequest: !locked,
    request: (field) => event.requests.find((r) => r.field === field),
    changed: (field) =>
      (event.changedFields ?? []).includes(field) ||
      (field === 'schedule' && (event.changedFields ?? []).some((f) => ['frequency', 'recurrenceRule', 'startDate', 'endDate', 'occurrences'].includes(f))) ||
      (field === 'startTime' && (event.changedFields ?? []).includes('endTime')),
    ask: (field) => setAsking({ field }),
    undo: store.undoRequest,
  };

  const approve = () => {
    store.decide(key, 'APPROVED');
    toast.success(`${event.title}: event information approved.`);
  };

  return (
    <div className="flex flex-col gap-4 min-h-full">
      <EventReviewHeader plan={plan} event={event} step={1} />

      {event.change && (
        <div className="rounded-md border border-[#90CDF4] bg-[#EBF8FF] px-4 py-2.5 text-[12px] text-[#2B6CB0]">
          {event.change === 'ADDED' ? 'New event in this round.' : `Changed since the last round: ${(event.changedFields ?? []).map((f) => FIELD_LABELS[f] ?? f).join(', ')}.`}
        </div>
      )}

      <div className="grid grid-cols-[300px_1fr] gap-4 items-start">
        {/* Review tree */}
        <div className="bg-white rounded-lg border border-[#EDF2F7] shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#EDF2F7]">
            <span className="text-[11px] font-bold uppercase tracking-wider text-text-secondary">Review tree</span>
            <span className="rounded border border-[#F6E05E] bg-[#FFFAEB] px-2 py-0.5 text-[10px] font-bold text-[#B7791F]">
              Total: {approvedUnits}/{totalUnits} approved
            </span>
          </div>
          <div className="p-3">
            <div className="flex flex-col gap-1">
              {SECTION_KEYS.map((k, i) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setActive(k)}
                  className={cn(
                    'flex items-center gap-3 rounded-md px-2.5 py-2 text-left border transition-colors',
                    active === k ? 'bg-[#EEF5F4] border-[#A8CEC9]' : 'border-transparent hover:bg-[#F7FAFA]',
                  )}
                >
                  <span className={cn('size-6 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0', dotState(event.sections[k]))}>
                    {event.sections[k] === 'APPROVED' ? <Check size={12} strokeWidth={3} /> : i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-semibold text-text-primary">
                      {i + 1}. {SECTION_META[k].title}
                    </span>
                    <span className="block text-[11px] text-text-muted truncate">{SECTION_META[k].hint}</span>
                  </span>
                  {event.sections[k] === 'CHANGE_REQUESTED' && <span className="size-2 rounded-full bg-[#E53E3E]" title="Change requested" />}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => navigate(`/approval-queue/${plan.id}/events/${event.id}/budget`)}
              className="mt-3 w-full flex items-center justify-between rounded-md border border-dashed border-[#CBD5E0] px-3 py-2 text-[12px] font-semibold text-text-secondary hover:bg-[#F7FAFA]"
            >
              Detail budget ({stats.itemsApproved}/{stats.itemCount} items)
              <ArrowRight size={13} />
            </button>
          </div>
        </div>

        {/* Section */}
        <div className="bg-white rounded-lg border border-[#EDF2F7] shadow-sm overflow-hidden">
          <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-[#EDF2F7]">
            <div className="flex items-start gap-3">
              <span className="size-8 rounded-md bg-[#103633] text-white flex items-center justify-center text-[14px] font-bold">{index + 1}</span>
              <div>
                <h2 className="text-[16px] font-bold text-text-primary">
                  Section {index + 1}: {SECTION_META[active].title}
                </h2>
                <p className="text-[12px] text-text-muted mt-0.5">{SECTION_SUB[active]}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {!locked && SECTION_FIELDS[active].length > 0 && (
                <button
                  type="button"
                  onClick={() => setAsking({ field: SECTION_FIELDS[active][0], fields: [...SECTION_FIELDS[active]] })}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-semibold text-[#9C4221] border border-[#FBD38D] bg-[#FFFAF0] rounded-md hover:bg-[#FEEBC8]"
                >
                  <Pencil size={12} /> Request Change
                </button>
              )}
              <DecisionBadge decision={decision} label={decision === 'PENDING' ? 'In review' : undefined} />
            </div>
          </div>

          <div className="p-5">
            {!locked && SECTION_FIELDS[active].length > 0 && (
              <p className="mb-3 text-[11px] text-text-muted">Hover a value and click “Request change” to ask the club to fix that field.</p>
            )}
            <SectionBody section={active} event={event} ctl={ctl} />
          </div>

          <div className="px-5 py-3 border-t border-[#EDF2F7] flex items-center justify-between gap-2">
            <span className="text-[12px] text-text-muted">
              {index > 0 && (
                <button type="button" onClick={() => setActive(SECTION_KEYS[index - 1])} className="font-semibold text-[#103633] hover:underline">
                  ← {SECTION_META[SECTION_KEYS[index - 1]].title}
                </button>
              )}
            </span>
            {index < SECTION_KEYS.length - 1 ? (
              <button type="button" onClick={() => setActive(SECTION_KEYS[index + 1])} className="text-[12px] font-semibold text-[#103633] hover:underline">
                Next: {SECTION_META[SECTION_KEYS[index + 1]].title} →
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate(`/approval-queue/${plan.id}/events/${event.id}/budget`)}
                className="flex items-center gap-1.5 px-4 py-2 text-[12px] font-bold text-white bg-[#103633] rounded-md hover:bg-[#164844]"
              >
                Continue to Detail Budget <ArrowRight size={14} />
              </button>
            )}
          </div>
        </div>
      </div>

      <span className="flex-1" />
      {/* Footer: approve the event information as a whole */}
      <div className="sticky bottom-0 -mx-6 -mb-6 z-20 bg-white border-t border-[#EDF2F7] px-6 py-3 flex items-center justify-between shadow-[0_-2px_8px_rgba(16,54,51,0.06)]">
        <span className="flex items-center gap-2 text-[12px] text-text-muted">
          <span className={cn('size-2 rounded-full', infoApproved ? 'bg-[#38A169]' : event.requests.length ? 'bg-[#E53E3E]' : 'bg-[#D69E2E]')} />
          {locked
            ? 'The review of this submission is closed.'
            : infoApproved
              ? 'Event information approved.'
              : event.requests.length
                ? `${event.requests.length} change request(s) on this event.`
                : 'Approve the event information once every section is fine.'}
        </span>
        {!locked &&
          (infoApproved || event.requests.length > 0 ? (
            <button
              type="button"
              disabled={store.busy}
              onClick={() => store.decide(sectionKey(event.id, 'vendors'), 'PENDING')}
              className="flex items-center gap-1.5 px-4 py-2 text-[12px] font-semibold border border-[#E2E8F0] rounded-md hover:bg-[#F7FAFA]"
              title="Take back the decision and the change requests on this event"
            >
              <RotateCcw size={13} /> Undo all
            </button>
          ) : (
            <button
              type="button"
              disabled={store.busy}
              onClick={approve}
              className="flex items-center gap-1.5 px-5 py-2 text-[12px] font-bold text-white bg-[#103633] rounded-md hover:bg-[#164844] disabled:opacity-50"
            >
              <Check size={14} /> Approve
            </button>
          ))}
      </div>

      {asking && (
        <RequestChangeDialog
          subject={event.title}
          defaultField={asking.field}
          fields={(asking.fields ?? [asking.field!]).map((f) => ({ value: f, label: FIELD_LABELS[f] ?? f }))}
          onCancel={() => setAsking(null)}
          onSubmit={(message, field) => {
            store.requestChange(key, message, field);
            setAsking(null);
          }}
        />
      )}
    </div>
  );
}
