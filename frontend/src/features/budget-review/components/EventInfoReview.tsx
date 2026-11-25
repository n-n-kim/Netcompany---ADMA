import { useState } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { ArrowRight, Check, Pencil, RotateCcw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useReviewPlan } from '../hooks/useReviewPlans';
import { eventStats, sectionKey, SECTION_KEYS } from '../utils/review';
import type { EventSectionKey, ReviewDecision, ReviewEvent } from '../types';
import { DecisionBadge, RequestChangeDialog } from './ReviewParts';
import { EventReviewHeader } from './EventReviewHeader';

const SECTION_META: Record<EventSectionKey, { title: string; hint: string }> = {
  basic: { title: 'Basic Info', hint: 'Title, location, pax & contact' },
  recurrence: { title: 'Recurrence & Rules', hint: 'Dates, RRULE & sessions' },
  agenda: { title: 'Agenda & Timeline', hint: 'Schedule & time slots' },
  contributors: { title: 'Contributors Team', hint: 'Staff assignment & roles' },
};

const SECTION_SUB: Record<EventSectionKey, string> = {
  basic: 'Core entity credentials, venue, expected pax & contacts',
  recurrence: 'Automated recurrence syntax & generated sessions',
  agenda: 'Session timetable & assigned PICs',
  contributors: 'Key staff assignments & operations governance',
};

function Field({ label, children, mono }: { label: string; children: React.ReactNode; mono?: boolean }) {
  return (
    <div className="rounded-md border border-[#EDF2F7] bg-[#FAFCFC] px-3.5 py-3">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">{label}</p>
      <div className={cn('mt-1 text-[13px] font-semibold text-text-primary', mono && 'font-mono text-[#2F855A]')}>{children}</div>
    </div>
  );
}

const durationHours = (start: string, end: string) => {
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  return (((eh * 60 + em - (sh * 60 + sm)) + 1440) % 1440) / 60;
};

function SectionBody({ section, event }: { section: EventSectionKey; event: ReviewEvent }) {
  if (section === 'basic') {
    return (
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <Field label="Event title">{event.description ?? event.title}</Field>
        </div>
        <Field label="Event code">
          <span className="font-mono">{event.code}</span>
        </Field>
        <Field label="Time slot">{event.timeSlot}</Field>
        <div className="col-span-2">
          <Field label="Location & address">{event.location}</Field>
        </div>
        <Field label="Expected attendance">{event.expectedParticipants} participants</Field>
        <Field label="Dates">
          {event.startDate === event.endDate ? event.startDate : `${event.startDate} → ${event.endDate}`}
        </Field>
      </div>
    );
  }

  if (section === 'recurrence') {
    return (
      <div className="grid grid-cols-2 gap-3">
        <Field label="Base frequency mode">{event.frequencyLabel}</Field>
        <Field label="Recurrence window">
          {event.startDate === event.endDate ? event.startDate : `${event.startDate} → ${event.endDate}`} ({event.sessionCount}{' '}
          {event.sessionCount === 1 ? 'session' : 'sessions'})
        </Field>
        <div className="col-span-2">
          <Field label="RRULE syntax (iCalendar standard)">
            <span className="block rounded border border-[#E2E8F0] bg-white px-3 py-2 font-mono text-[12px] text-text-primary">
              {event.rrule}
            </span>
          </Field>
        </div>
      </div>
    );
  }

  if (section === 'agenda') {
    const total = event.agenda.reduce((h, a) => h + durationHours(a.start, a.end), 0);
    return (
      <div>
        <div className="flex items-center justify-between mb-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-text-secondary">Timetable & person in charge</p>
          <span className="rounded bg-[#EDF2F7] px-2 py-0.5 text-[10px] font-bold uppercase text-text-muted">
            {Math.round(total * 10) / 10} hours dedicated
          </span>
        </div>
        <div className="rounded-md border border-[#EDF2F7] overflow-hidden">
          <div className="grid grid-cols-[100px_1fr_130px_160px] gap-3 px-3 py-2 bg-[#F7FAFA] text-[10px] font-semibold uppercase tracking-wider text-text-muted">
            <span>Time slot</span>
            <span>Agenda item & description</span>
            <span>Location</span>
            <span>PIC</span>
          </div>
          {event.agenda.map((a) => (
            <div key={a.id} className="grid grid-cols-[100px_1fr_130px_160px] gap-3 px-3 py-2.5 border-t border-[#F1F5F5] text-[12px]">
              <span className="font-mono font-semibold text-text-primary">
                {a.start} – {a.end}
              </span>
              <span>
                <span className="block font-semibold text-text-primary">{a.activity}</span>
                {a.description && <span className="text-text-muted">{a.description}</span>}
              </span>
              <span className="text-text-secondary">{a.location ?? '—'}</span>
              <span className="font-medium text-text-primary">{a.pic ?? '—'}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-3">
      {event.contributors.map((c) => (
        <div key={c.id} className="rounded-md border border-[#EDF2F7] bg-[#FAFCFC] px-3.5 py-3">
          <p className="text-[14px] font-bold text-text-primary">{c.name}</p>
          <p className="text-[12px] font-semibold text-[#2F855A]">{c.role}</p>
          {c.responsibility && <p className="text-[12px] text-text-muted mt-1">{c.responsibility}</p>}
        </div>
      ))}
    </div>
  );
}

const dotState = (d: ReviewDecision) =>
  d === 'APPROVED' ? 'bg-[#2F855A] text-white' : d === 'CHANGE_REQUESTED' ? 'bg-[#E53E3E] text-white' : 'bg-[#103633] text-white';

/** Step 1 of an event review: the information sections, approved one by one. */
export function EventInfoReview({ planId, eventId }: { planId: string; eventId: string }) {
  const navigate = useNavigate();
  const { entry, store } = useReviewPlan(planId);
  const [active, setActive] = useState<EventSectionKey>('basic');
  const [requesting, setRequesting] = useState(false);

  const plan = entry?.plan;
  const event = plan?.events.find((e) => e.id === eventId);
  if (!entry || !plan || !event) {
    return <p className="py-16 text-center text-[13px] text-text-muted">This event does not exist.</p>;
  }

  const locked = entry.status === 'APPROVED' || entry.status === 'REJECTED';
  const stats = eventStats(event);
  const decision = event.sections[active];
  const index = SECTION_KEYS.indexOf(active);
  const totalUnits = SECTION_KEYS.length + stats.itemCount;
  const approvedUnits = stats.sectionsApproved + stats.itemsApproved;

  const approve = () => {
    store.decide(sectionKey(event.id, active), 'APPROVED');
    toast.success(`${SECTION_META[active].title} approved.`);
    const next = SECTION_KEYS.slice(index + 1).find((k) => event.sections[k] !== 'APPROVED');
    if (next) setActive(next);
  };

  return (
    <div className="flex flex-col gap-4">
      <EventReviewHeader plan={plan} event={event} step={1} />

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
            <p className="flex items-center gap-2 px-1 pb-2 text-[11px] font-bold uppercase tracking-wider text-text-primary">
              <span className="size-2 rounded-full bg-[#103633]" />
              1. All sessions (event base)
            </p>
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
                  <DecisionBadge decision={event.sections[k]} label={event.sections[k] === 'PENDING' ? 'In review' : undefined} />
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => navigate(`/approval-queue/${plan.id}/events/${event.id}/budget`)}
              className="mt-3 w-full flex items-center justify-between rounded-md border border-dashed border-[#CBD5E0] px-3 py-2 text-[12px] font-semibold text-text-secondary hover:bg-[#F7FAFA]"
            >
              2. Detail budget ({stats.itemsApproved}/{stats.itemCount} items)
              <ArrowRight size={13} />
            </button>
          </div>
        </div>

        {/* Section */}
        <div className="bg-white rounded-lg border border-[#EDF2F7] shadow-sm overflow-hidden">
          <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-[#EDF2F7]">
            <div className="flex items-start gap-3">
              <span className="size-8 rounded-md bg-[#103633] text-white flex items-center justify-center text-[14px] font-bold">
                {index + 1}
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-[16px] font-bold text-text-primary">
                    Section {index + 1}: {SECTION_META[active].title}
                  </h2>
                  <span className="rounded bg-[#EDF2F7] px-2 py-0.5 text-[10px] font-bold uppercase text-text-muted">All sessions (base)</span>
                </div>
                <p className="text-[12px] text-text-muted mt-0.5">{SECTION_SUB[active]}</p>
              </div>
            </div>
            <DecisionBadge decision={decision} label={decision === 'PENDING' ? 'In review' : undefined} />
          </div>

          <div className="p-5">
            <SectionBody section={active} event={event} />
          </div>

          <div className="px-5 py-3 border-t border-[#EDF2F7] flex items-center gap-2">
            {locked ? (
              <span className="text-[12px] text-text-muted">The plan review is closed.</span>
            ) : decision === 'PENDING' ? (
              <>
                <button type="button" onClick={approve} className="flex items-center gap-1.5 px-4 py-2 text-[12px] font-bold text-white bg-[#103633] rounded-md hover:bg-[#164844]">
                  <Check size={14} /> Approve Section
                </button>
                <button type="button" onClick={() => setRequesting(true)} className="flex items-center gap-1.5 px-3.5 py-2 text-[12px] font-semibold text-[#9C4221] border border-[#FBD38D] bg-[#FFFAF0] rounded-md hover:bg-[#FEEBC8]">
                  <Pencil size={13} /> Request Change
                </button>
              </>
            ) : (
              <button type="button" onClick={() => store.decide(sectionKey(event.id, active), 'PENDING')} className="flex items-center gap-1.5 px-3.5 py-2 text-[12px] font-semibold border border-[#E2E8F0] rounded-md hover:bg-[#F7FAFA]">
                <RotateCcw size={13} /> Undo
              </button>
            )}
            <span className="flex-1" />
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

      {requesting && (
        <RequestChangeDialog
          subject={`${event.title} — ${SECTION_META[active].title}`}
          onCancel={() => setRequesting(false)}
          onSubmit={(message) => {
            store.decide(sectionKey(event.id, active), 'CHANGE_REQUESTED');
            store.addComment(sectionKey(event.id, active), message);
            setRequesting(false);
            toast.success('Change requested on this section.');
          }}
        />
      )}
    </div>
  );
}
