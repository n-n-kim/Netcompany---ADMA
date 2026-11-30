import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Users } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ApprovalState } from '@/types/planning';
import type { BudgetEvent, CalendarSession } from '../types';
import { VndAmount } from './VndAmount';
import { SessionItemsDialog } from './SessionItemsDialog';

// Expand | Name | Frequency | Participants | Occurrences | Start date | End date | Status | Total budget | Actions
// The name takes a share like the other columns and wraps when long.
export const EVENT_GRID = 'grid-cols-[32px_minmax(120px,1.3fr)_minmax(120px,1.1fr)_minmax(90px,0.8fr)_minmax(90px,0.8fr)_minmax(95px,0.9fr)_minmax(95px,0.9fr)_minmax(115px,1fr)_minmax(120px,1.1fr)_60px]';

const APPROVAL: Record<ApprovalState, { label: string; className: string }> = {
  DRAFT: { label: 'Not approved', className: 'bg-[#EDF2F7] text-[#4A5568] border-[#CBD5E0]' },
  APPROVED: { label: 'Approved', className: 'bg-[#F0FFF4] text-[#276749] border-[#9AE6B4]' },
  MODIFIED: { label: 'Changed', className: 'bg-[#FFFAF0] text-[#C05621] border-[#FBD38D]' },
};

export function ApprovalBadge({ state }: { state: ApprovalState }) {
  const s = APPROVAL[state];
  return (
    <span
      className={cn('inline-flex px-2 py-0.5 rounded border text-[10px] font-bold uppercase tracking-wider whitespace-nowrap', s.className)}
      title={state === 'MODIFIED' ? 'Approved before, edited since: goes into the next adjustment request' : undefined}
    >
      {s.label}
    </span>
  );
}

// ─── Calendar of the event's sessions ────────────────────────────────────────

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const monthKey = (iso: string) => iso.slice(0, 7);
const pad = (n: number) => String(n).padStart(2, '0');

/** Month calendar of the event: each session sits on its date with its time and budget. */
function EventCalendar({ event }: { event: BudgetEvent }) {
  const navigate = useNavigate();
  // a session clicked: its budget items open in a dialog
  const [openSession, setOpenSession] = useState<CalendarSession | null>(null);
  const byDate = useMemo(() => {
    const map = new Map<string, CalendarSession[]>();
    for (const s of event.sessions) map.set(s.date, [...(map.get(s.date) ?? []), s]);
    return map;
  }, [event.sessions]);
  const months = useMemo(() => [...new Set(event.sessions.map((s) => monthKey(s.date)))], [event.sessions]);
  const [month, setMonth] = useState(months[0] ?? monthKey(event.dateStart));

  const [y, m] = month.split('-').map(Number);
  const first = new Date(y, m - 1, 1);
  const daysInMonth = new Date(y, m, 0).getDate();
  const cells: Array<number | null> = [...Array(first.getDay()).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);

  const inMonth = event.sessions.filter((s) => monthKey(s.date) === month);
  const planned = inMonth.filter((s) => !s.skipped);
  const monthBudget = planned.reduce((sum, s) => sum + s.budget, 0);
  const idx = months.indexOf(month);
  const go = (step: number) => {
    // jump between months that have sessions; plain month step when there is none
    if (idx >= 0 && months[idx + step]) return setMonth(months[idx + step]);
    const d = new Date(y, m - 1 + step, 1);
    setMonth(`${d.getFullYear()}-${pad(d.getMonth() + 1)}`);
  };
  const todayIso = new Date().toISOString().slice(0, 10);

  return (
    <div className="bg-[#EAF1F0] px-4 pt-3 pb-4 pl-12">
      <div className="rounded-md border border-[#D3E1DF] bg-white overflow-hidden">
        {/* Toolbar */}
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-b border-[#EDF2F7] bg-[#FAFCFC]">
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => go(-1)} className="p-1 rounded border border-[#E2E8F0] hover:bg-white" title="Previous month">
              <ChevronLeft size={14} />
            </button>
            <span className="min-w-[130px] text-center text-[13px] font-bold text-text-primary">
              {first.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
            </span>
            <button type="button" onClick={() => go(1)} className="p-1 rounded border border-[#E2E8F0] hover:bg-white" title="Next month">
              <ChevronRight size={14} />
            </button>
            <span className="ml-2 text-[12px] text-text-muted">
              {planned.length} session{planned.length === 1 ? '' : 's'}
              {inMonth.length > planned.length && ` · ${inMonth.length - planned.length} excluded`}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-[12px] text-text-muted">
              Month budget: <VndAmount amount={monthBudget} size="sm" className="text-[#103633]" />
            </span>
            <button
              type="button"
              onClick={() => navigate(`/planning/events/${event.id}/edit`)}
              className="flex items-center gap-1.5 h-7 px-2.5 rounded border border-[#103633] text-[11px] font-semibold text-[#103633] hover:bg-[#EEF5F4]"
              title="Move, add or exclude sessions on the event's schedule"
            >
              <CalendarDays size={12} /> Edit sessions
            </button>
          </div>
        </div>

        {/* Weekdays */}
        <div className="grid grid-cols-7 border-b border-[#EDF2F7] bg-[#F7FAFA]">
          {WEEKDAYS.map((d) => (
            <span key={d} className="px-2 py-1.5 text-[10px] font-bold uppercase tracking-wider text-text-muted">
              {d}
            </span>
          ))}
        </div>

        {/* Days */}
        <div className="grid grid-cols-7">
          {cells.map((day, i) => {
            const iso = day ? `${month}-${pad(day)}` : '';
            const list = day ? byDate.get(iso) ?? [] : [];
            return (
              <div
                key={i}
                className={cn(
                  'min-h-[76px] border-b border-r border-[#F1F5F5] p-1.5 flex flex-col gap-1',
                  (i + 1) % 7 === 0 && 'border-r-0',
                  !day && 'bg-[#FAFCFC]',
                )}
              >
                {day && (
                  <span className={cn('text-[11px] font-semibold', iso === todayIso ? 'text-white bg-[#103633] rounded-full size-5 flex items-center justify-center' : 'text-text-muted')}>
                    {day}
                  </span>
                )}
                {list.map((s) => (
                  <div
                    key={s.id}
                    role={s.skipped ? undefined : 'button'}
                    onClick={s.skipped ? undefined : () => setOpenSession(s)}
                    title={
                      s.skipped
                        ? 'Excluded: not held, costs nothing'
                        : `${s.startTime} – ${s.endTime} · ${s.items} item${s.items === 1 ? '' : 's'}${s.extra ? ' · extra session' : ''}`
                    }
                    className={cn(
                      'rounded px-1.5 py-1 text-[10px] leading-tight',
                      !s.skipped && 'cursor-pointer hover:ring-2 hover:ring-[#68D391]',
                      s.skipped
                        ? 'border border-dashed border-[#CBD5E0] text-[#A0AEC0] line-through'
                        : s.extra
                          ? 'bg-[#3182CE] text-white'
                          : 'bg-[#103633] text-white',
                    )}
                  >
                    <span className="block font-semibold">
                      {s.startTime} – {s.endTime}
                    </span>
                    {!s.skipped && <VndAmount amount={s.budget} size="sm" className="!text-[10px] !font-medium opacity-90" />}
                  </div>
                ))}
              </div>
            );
          })}
        </div>

        {openSession && (
          <SessionItemsDialog
            eventId={event.id}
            participants={event.participants}
            session={openSession}
            onClose={() => setOpenSession(null)}
          />
        )}

        {/* Legend */}
        <div className="flex items-center gap-4 px-4 py-2 border-t border-[#EDF2F7] text-[11px] text-text-muted">
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-[#103633]" /> Session from the rule
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-[#3182CE]" /> Extra session
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm border border-dashed border-[#A0AEC0]" /> Excluded
          </span>
        </div>
      </div>
    </div>
  );
}

// ─── Event Row ────────────────────────────────────────────────────────────────

export function EventRow({ event }: { event: BudgetEvent }) {
  const navigate = useNavigate();
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="border-b border-[#EDF2F7] last:border-b-0">
      {/* Main event row */}
      <div
        className={cn(`grid ${EVENT_GRID} gap-0 px-4 py-3 items-center cursor-pointer`, 'hover:bg-[#F7FAFA] transition-colors', expanded && 'bg-[#EAF1F0]')}
        onClick={() => setExpanded((v) => !v)}
      >
        <span className="flex items-center">
          <ChevronDown size={16} className={cn('text-text-muted transition-transform duration-200', !expanded && '-rotate-90')} />
        </span>

        <p className="min-w-0 break-words pr-3 text-[14px] font-semibold leading-snug text-text-primary">
          {event.name}
        </p>

        <span className="text-[13px] text-text-secondary">{event.frequencyLabel}</span>

        <span className="flex items-center gap-1.5 text-[13px] text-text-secondary">
          <Users size={13} className="text-[#103633]" />
          {event.participants.toLocaleString('vi-VN')}
        </span>

        <span className="flex items-center gap-1.5 text-[13px] text-text-secondary" title="Sessions held (excluded dates not counted)">
          <CalendarDays size={13} className="text-[#103633]" />
          {event.sessions.filter((s) => !s.skipped).length}
        </span>

        <span className="text-[13px] text-text-secondary">{event.dateStart}</span>
        <span className="text-[13px] text-text-secondary">{event.dateEnd}</span>

        <span>
          <ApprovalBadge state={event.approvalState} />
        </span>

        <span className="text-right pr-2">
          <VndAmount amount={event.summary?.annualBudget ?? 0} size="sm" className="text-text-primary" />
        </span>

        <span className="text-right" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => navigate(`/planning/events/${event.id}/edit`)}
            className="text-[11px] font-semibold text-[#103633] hover:text-[#164844] hover:underline transition-colors"
          >
            EDIT
          </button>
        </span>
      </div>

      {/* Expanded: the sessions on a calendar */}
      {expanded && (
        <div className="border-t border-[#EDF2F7]">
          <EventCalendar event={event} />
        </div>
      )}
    </div>
  );
}
