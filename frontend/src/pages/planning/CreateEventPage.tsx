import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import {
  X,
  MapPin,
  ChevronDown,
  CalendarDays,
  Clock,
  Plus,
  Trash2,
  Pencil,
  GripVertical,
  UserPlus,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Check,
  RotateCcw,
  Repeat,
  Store,
  Lock,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import {
  generateDates,
  plannedDates,
  regenerateOccurrences,
  useEventEditorData,
  useSaveEventInfo,
  VendorSelect,
  type EventFrequency,
  type EventSchedule,
  type MonthlyMode,
  type OccurrenceDraft,
  type RecurrenceRule,
} from '@/features/budget-planning';
import type { ClubMember, Vendor } from '@/types/planning';
import { getApiErrorMessage } from '@/utils/api-error';
import { BudgetBreakdownView } from './BudgetBreakdownView';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface AgendaItem {
  /** server id, or `new-…` until saved */
  id: string;
  timeStart: string;
  timeEnd: string;
  activity: string;
  description: string;
}

export interface Contributor {
  id: string;
  /** id of the saved assignment (edit mode) */
  assignmentId?: string;
  userId?: string;
  initials: string;
  name: string;
  role: string;
  responsibility: string;
  color: string;
}

export interface BasicInfo {
  title: string;
  description: string;
  location: string;
  participants: string;
}

// ─── Section Wrapper ──────────────────────────────────────────────────────────

function Section({
  number,
  title,
  children,
  action,
}: {
  number: number;
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="bg-white rounded-lg border border-[#EDF2F7] shadow-sm overflow-hidden">
      {/* Section header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-[#EDF2F7]">
        <div className="flex items-center gap-3">
          <div className="w-1 h-5 bg-[#103633] rounded-full" />
          <h2 className="text-[13px] font-bold tracking-widest uppercase text-[#103633]">
            {number}. {title}
          </h2>
        </div>
        {action}
      </div>

      {/* Section body */}
      <div className="px-6 py-5">{children}</div>
    </div>
  );
}

// ─── Form field helpers ───────────────────────────────────────────────────────

function Label({ children, required }: { children: React.ReactNode; required?: boolean }) {
  return (
    <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#718096] mb-1.5">
      {children}
      {required && <span className="text-red-500 ml-0.5">*</span>}
    </label>
  );
}

function Input({
  id,
  placeholder,
  value,
  onChange,
  className,
  type = 'text',
  prefix,
}: {
  id?: string;
  placeholder?: string;
  value?: string;
  onChange?: (v: string) => void;
  className?: string;
  type?: string;
  prefix?: React.ReactNode;
}) {
  return (
    <div className={cn('relative flex items-center', className)}>
      {prefix && (
        <span className="absolute left-3 text-[#718096] flex items-center pointer-events-none">
          {prefix}
        </span>
      )}
      <input
        id={id}
        type={type}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        className={cn(
          'w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-[13px] text-[#181c1e] placeholder:text-[#A0AEC0]',
          'focus:outline-none focus:ring-2 focus:ring-[#103633]/30 focus:border-[#103633] transition-all',
          prefix && 'pl-8',
        )}
      />
    </div>
  );
}

function Textarea({
  id,
  placeholder,
  value,
  onChange,
  rows = 3,
}: {
  id?: string;
  placeholder?: string;
  value?: string;
  onChange?: (v: string) => void;
  rows?: number;
}) {
  return (
    <textarea
      id={id}
      placeholder={placeholder}
      value={value}
      onChange={(e) => onChange?.(e.target.value)}
      rows={rows}
      className="w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-[13px] text-[#181c1e] placeholder:text-[#A0AEC0] resize-none focus:outline-none focus:ring-2 focus:ring-[#103633]/30 focus:border-[#103633] transition-all"
    />
  );
}

function Select({
  id,
  value,
  onChange,
  options,
  placeholder,
}: {
  id?: string;
  value?: string;
  onChange?: (v: string) => void;
  options: { label: string; value: string }[];
  placeholder?: string;
}) {
  return (
    <div className="relative">
      <select
        id={id}
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        className="w-full appearance-none rounded-md border border-[#E2E8F0] bg-white px-3 py-2 pr-8 text-[13px] text-[#181c1e] focus:outline-none focus:ring-2 focus:ring-[#103633]/30 focus:border-[#103633] transition-all"
      >
        {placeholder && (
          <option value="" disabled>
            {placeholder}
          </option>
        )}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown
        size={14}
        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#718096] pointer-events-none"
      />
    </div>
  );
}

// ─── Section 1: Basic Information ────────────────────────────────────────────

function BasicInformationSection({
  data,
  onChange,
}: {
  data: BasicInfo;
  onChange: (patch: Partial<BasicInfo>) => void;
}) {
  return (
    <Section number={1} title="Basic Information">
      {/* Title */}
      <div className="mb-4">
        <Label required>Event Title</Label>
        <Input
          id="event-title"
          placeholder="e.g. Weekly Badminton Training"
          value={data.title}
          onChange={(v) => onChange({ title: v })}
        />
      </div>

      {/* Description */}
      <div className="mb-4">
        <Label>Description (Text)</Label>
        <Textarea
          id="event-description"
          placeholder="Describe the event purpose, activities, and target audience…"
          value={data.description}
          onChange={(v) => onChange({ description: v })}
          rows={3}
        />
      </div>

      {/* Location */}
      <div className="mb-4">
        <Label required>Location / Venue Name</Label>
        <Input
          id="event-location"
          placeholder="e.g. After Dark Arena Badminton Court, Level 3…"
          value={data.location}
          onChange={(v) => onChange({ location: v })}
          prefix={<MapPin size={13} />}
        />
      </div>

      {/* Expected Participants */}
      <div className="w-48">
        <Label required>Expected Participants / Session</Label>
        <div className="relative flex items-center">
          <Input
            id="event-participants"
            type="number"
            placeholder="0"
            value={data.participants}
            onChange={(v) => onChange({ participants: v })}
            className="flex-1"
          />
          <span className="absolute right-3 text-[12px] text-[#718096]">attendees</span>
        </div>
      </div>
    </Section>
  );
}

// ─── Section 2: Schedule & Recurrence ─────────────────────────────────────────
//
// Step 1: configure the rule (once / weekly / monthly, dates, time). Once = one date, no calendar.
// Step 2 (weekly / monthly, after "Apply rule"): the generated sessions on a calendar, where the club
// adds extra sessions (drag on an empty day), moves sessions (drag them) and excludes them (click).
// Dates are generated in the browser with the same algorithm as the server (generateDates) and must
// stay inside the plan's operation year (FY N = Jan 1 .. Dec 31 of year N).

const SLOT_MINUTES = 30;
const SLOT_H = 24; // 24px per half-hour slot => 48px per hour
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const SET_POS_LABEL: Record<number, string> = { 1: 'First', 2: 'Second', 3: 'Third', 4: 'Fourth', [-1]: 'Last' };
const FREQ_LABELS: Record<EventFrequency, string> = { ONCE: 'Once', WEEKLY: 'Weekly', MONTHLY: 'Monthly' };

/** The schedule as applied (what is saved with the event). */
export interface AppliedSchedule {
  schedule: EventSchedule;
  /** HH:mm */
  startTime: string;
  endTime: string;
}

const pad = (n: number) => String(n).padStart(2, '0');
const toDateStr = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseDateStr = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};
/** 1 = Monday .. 7 = Sunday */
const isoWeekday = (d: Date) => (d.getDay() === 0 ? 7 : d.getDay());
const slotToTime = (slot: number) => (slot >= 48 ? '23:59' : `${pad(Math.floor((slot * SLOT_MINUTES) / 60))}:${pad((slot * SLOT_MINUTES) % 60)}`);
const timeToSlot = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return Math.floor(((h || 0) * 60 + (m || 0)) / SLOT_MINUTES);
};
const minutesOf = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};

function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}min`;
}

function getHourLabel(h: number): string {
  if (h === 0) return '12 AM';
  if (h < 12) return `${h} AM`;
  if (h === 12) return '12 PM';
  return `${h - 12} PM`;
}

function getMiniCalendarDays(year: number, month: number) {
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysInPrevMonth = new Date(year, month, 0).getDate();
  const days: { day: number; isCurrentMonth: boolean; dateObj: Date }[] = [];
  for (let i = firstDay - 1; i >= 0; i--) days.push({ day: daysInPrevMonth - i, isCurrentMonth: false, dateObj: new Date(year, month - 1, daysInPrevMonth - i) });
  for (let day = 1; day <= daysInMonth; day++) days.push({ day, isCurrentMonth: true, dateObj: new Date(year, month, day) });
  for (let day = 1; days.length < 42; day++) days.push({ day, isCurrentMonth: false, dateObj: new Date(year, month + 1, day) });
  return days;
}

/** The 7 days (Sunday → Saturday) of the week containing `baseDate`. */
function getWeekDays(baseDate: Date) {
  const start = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() - baseDate.getDay());
  const labels = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    return { dateObj: d, label: labels[i], date: d.getDate(), isToday: d.toDateString() === new Date().toDateString() };
  });
}

function formatHeaderTitle(currentDate: Date, viewMode: 'week' | 'day'): string {
  if (viewMode === 'day') {
    return currentDate.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  }
  const days = getWeekDays(currentDate);
  const start = days[0].dateObj;
  const end = days[6].dateObj;
  const short = (d: Date) => d.toLocaleDateString('en-US', { month: 'short' });
  if (start.getMonth() === end.getMonth()) {
    return `${start.toLocaleDateString('en-US', { month: 'long' })} ${start.getDate()} – ${end.getDate()}, ${start.getFullYear()}`;
  }
  if (start.getFullYear() === end.getFullYear()) {
    return `${short(start)} ${start.getDate()} – ${short(end)} ${end.getDate()}, ${start.getFullYear()}`;
  }
  return `${short(start)} ${start.getDate()}, ${start.getFullYear()} – ${short(end)} ${end.getDate()}, ${end.getFullYear()}`;
}

/** "Weekly on Mon, Wed · 18:00 – 20:00 (2h) · 2027-01-04 → 2027-06-28" */
function describeSchedule(applied: AppliedSchedule): string {
  const { schedule: s, startTime, endTime } = applied;
  const parts = [`${startTime} – ${endTime} (${formatDuration(Math.max(0, minutesOf(endTime) - minutesOf(startTime)))})`];
  if (s.frequency === 'ONCE') {
    parts.push(`once on ${s.startDate}`);
    return parts.join(' · ');
  }
  const r = s.recurrenceRule;
  const every = r && r.interval > 1 ? `Every ${r.interval} ${s.frequency === 'WEEKLY' ? 'weeks' : 'months'}` : FREQ_LABELS[s.frequency];
  if (s.frequency === 'WEEKLY') parts.push(`${every} on ${(r?.byWeekdays ?? []).map((d) => WEEKDAYS[d - 1]).join(', ')}`);
  else if (r?.monthlyMode === 'NTH_WEEKDAY' && r.bySetPos && r.byWeekday)
    parts.push(`${every} on the ${SET_POS_LABEL[r.bySetPos].toLowerCase()} ${WEEKDAYS[r.byWeekday - 1]}`);
  else parts.push(`${every} on day ${r?.byMonthDay}`);
  parts.push(`${s.startDate} → ${s.endDate}`);
  return parts.join(' · ');
}

/** Rule form of the dialog. */
interface RuleForm {
  frequency: EventFrequency;
  interval: number;
  byWeekdays: Set<number>;
  monthlyMode: MonthlyMode;
  byMonthDay: number;
  bySetPos: number;
  byWeekday: number;
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
}

function formToApplied(f: RuleForm): AppliedSchedule {
  const rule: RecurrenceRule | null =
    f.frequency === 'ONCE'
      ? null
      : f.frequency === 'WEEKLY'
        ? { interval: f.interval, byWeekdays: [...f.byWeekdays].sort((a, b) => a - b) }
        : f.monthlyMode === 'DAY_OF_MONTH'
          ? { interval: f.interval, monthlyMode: 'DAY_OF_MONTH', byMonthDay: f.byMonthDay }
          : { interval: f.interval, monthlyMode: 'NTH_WEEKDAY', bySetPos: f.bySetPos, byWeekday: f.byWeekday };
  return {
    schedule: {
      frequency: f.frequency,
      recurrenceRule: rule,
      startDate: f.startDate,
      endDate: f.frequency === 'ONCE' ? f.startDate : f.endDate,
    },
    startTime: f.startTime,
    endTime: f.endTime,
  };
}

function appliedToForm(a: AppliedSchedule): RuleForm {
  const r = a.schedule.recurrenceRule;
  const first = parseDateStr(a.schedule.startDate);
  return {
    frequency: a.schedule.frequency,
    interval: r?.interval ?? 1,
    byWeekdays: new Set(r?.byWeekdays?.length ? r.byWeekdays : [isoWeekday(first)]),
    monthlyMode: r?.monthlyMode ?? 'DAY_OF_MONTH',
    byMonthDay: r?.byMonthDay ?? first.getDate(),
    bySetPos: r?.bySetPos ?? Math.min(4, Math.ceil(first.getDate() / 7)),
    byWeekday: r?.byWeekday ?? isoWeekday(first),
    startDate: a.schedule.startDate,
    endDate: a.schedule.endDate,
    startTime: a.startTime,
    endTime: a.endTime,
  };
}

/** Problems of the rule form, shown in the dialog (the Save button stays disabled). */
function formErrors(f: RuleForm, range: { min: string; max: string }): string[] {
  const errors: string[] = [];
  if (!f.startDate) errors.push('Pick a start date.');
  if (f.frequency !== 'ONCE' && !f.endDate) errors.push('Pick an end date.');
  if (f.startDate && (f.startDate < range.min || f.startDate > range.max)) errors.push(`The start date must be in ${range.min.slice(0, 4)}.`);
  if (f.frequency !== 'ONCE' && f.endDate && (f.endDate < range.min || f.endDate > range.max))
    errors.push(`The end date must be in ${range.max.slice(0, 4)}.`);
  if (f.frequency !== 'ONCE' && f.startDate && f.endDate && f.endDate < f.startDate) errors.push('The end date is before the start date.');
  if (f.frequency === 'WEEKLY' && f.byWeekdays.size === 0) errors.push('Pick at least one day of the week.');
  if (!f.startTime || !f.endTime || minutesOf(f.endTime) <= minutesOf(f.startTime)) errors.push('The end time must be after the start time.');
  if (f.interval < 1 || f.interval > 12) errors.push('Repeat every 1 to 12 weeks / months.');
  return errors;
}

const hhmm = (t: string | null | undefined) => (t ? t.slice(0, 5) : '');
const sameRuleDays = (a: RuleForm, b: RuleForm) => JSON.stringify(formToApplied(a)) === JSON.stringify(formToApplied(b));

function emptyForm(range: { min: string; max: string }): RuleForm {
  const today = toDateStr(new Date());
  const start = today < range.min ? range.min : today > range.max ? range.max : today;
  const d = parseDateStr(start);
  return {
    frequency: 'WEEKLY',
    interval: 1,
    byWeekdays: new Set([isoWeekday(d)]),
    monthlyMode: 'DAY_OF_MONTH',
    byMonthDay: d.getDate(),
    bySetPos: Math.min(4, Math.ceil(d.getDate() / 7)),
    byWeekday: isoWeekday(d),
    startDate: start,
    endDate: '',
    startTime: '08:00',
    endTime: '10:00',
  };
}

/** Drag in progress on the calendar. */
type Drag =
  | { kind: 'create'; date: string; anchor: number; lo: number; hi: number; moved: boolean }
  | { kind: 'move'; from: string; dur: number; offset: number; date: string; lo: number; moved: boolean };

/**
 * Step 1: the rule (always shown). Once = one date + time, no calendar.
 * Step 2 (weekly / monthly, after "Apply rule"): the calendar with every session of the rule.
 *   - drag on an empty slot inside the series → new extra session (not from the rule)
 *   - drag a session → move it to another time / day (a moved rule date is excluded + re-added on the new day)
 *   - click a session → exclude it (click again to restore); click an extra session → remove it
 */
function RecurrenceSection({
  applied,
  occurrences,
  range,
  readOnly,
  onApply,
  onOccurrencesChange,
  onReset,
}: {
  applied: AppliedSchedule | null;
  occurrences: OccurrenceDraft[];
  /** Allowed dates: the operation year of the plan. */
  range: { min: string; max: string };
  readOnly: boolean;
  onApply: (next: AppliedSchedule) => void;
  onOccurrencesChange: (next: OccurrenceDraft[]) => void;
  onReset: () => void;
}) {
  // ── Rule form ──
  const [form, setForm] = useState<RuleForm>(() => (applied ? appliedToForm(applied) : emptyForm(range)));
  const setF = (patch: Partial<RuleForm>) => setForm((f) => ({ ...f, ...patch }));
  const errors = useMemo(() => formErrors(form, range), [form, range]);
  const previewDates = useMemo(() => {
    if (errors.length) return [] as string[];
    const next = formToApplied(form);
    return generateDates(next.schedule.frequency, next.schedule.recurrenceRule, next.schedule.startDate, next.schedule.endDate);
  }, [form, errors]);
  const dirty = !applied || !sameRuleDays(form, appliedToForm(applied));
  const isOnce = form.frequency === 'ONCE';

  // Once: nothing to arrange on a calendar, the date and time are applied as they are typed.
  useEffect(() => {
    if (readOnly || !isOnce || errors.length || !dirty) return;
    onApply(formToApplied(form));
  }, [form, isOnce, errors.length, dirty, readOnly]);

  const applyRule = () => {
    if (errors.length) return;
    if (previewDates.length === 0) {
      toast.error('This rule gives no date in the range. Change the days or the dates.');
      return;
    }
    const next = formToApplied(form);
    onApply(next);
    goTo(parseDateStr(next.schedule.startDate));
    toast.success(`Rule applied: ${previewDates.length} sessions. Adjust them on the calendar below.`);
  };

  // ── Calendar navigation (big and mini calendar show the same moment) ──
  const firstVisible = () => parseDateStr(applied?.schedule.startDate ?? form.startDate ?? range.min);
  const [currentDate, setCurrentDate] = useState<Date>(firstVisible);
  const [viewMode, setViewMode] = useState<'week' | 'day'>('week');
  const [miniDate, setMiniDate] = useState<Date>(() => {
    const d = firstVisible();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  function goTo(date: Date) {
    setCurrentDate(date);
    setMiniDate(new Date(date.getFullYear(), date.getMonth(), 1));
  }
  const shiftBy = (days: number) => goTo(new Date(currentDate.getFullYear(), currentDate.getMonth(), currentDate.getDate() + days));
  const shiftMonths = (months: number) => {
    const target = new Date(currentDate.getFullYear(), currentDate.getMonth() + months, 1);
    const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
    target.setDate(Math.min(currentDate.getDate(), lastDay));
    goTo(target);
  };

  const showCalendar = Boolean(applied) && applied!.schedule.frequency !== 'ONCE';
  const byDate = useMemo(() => new Map(occurrences.map((o) => [o.occurrenceDate, o])), [occurrences]);
  const plannedCount = occurrences.filter((o) => o.status === 'PLANNED').length;
  const excludedCount = occurrences.filter((o) => o.status === 'EXCLUDED').length;
  const manualCount = showCalendar ? occurrences.filter((o) => o.source === 'MANUAL').length : 0;
  const movedCount = occurrences.filter((o) => o.source === 'RULE' && o.status === 'PLANNED' && o.startTime).length;

  const ruleLo = applied ? timeToSlot(applied.startTime) : 16;
  const ruleDur = applied ? Math.max(1, Math.ceil((minutesOf(applied.endTime) - minutesOf(applied.startTime)) / SLOT_MINUTES)) : 4;
  const slotsOf = (o: OccurrenceDraft) => {
    const start = hhmm(o.startTime) || applied!.startTime;
    const end = hhmm(o.endTime) || applied!.endTime;
    const lo = timeToSlot(start);
    return { lo, hi: Math.max(lo, Math.ceil(minutesOf(end) / SLOT_MINUTES) - 1), start, end };
  };
  const inSeries = (d: string) => Boolean(applied) && d >= applied!.schedule.startDate && d <= applied!.schedule.endDate;

  /** Times stored on a date: null when equal to the rule's time (the date simply follows the rule). */
  const timesFor = (lo: number, hi: number) => {
    const start = slotToTime(lo);
    const end = slotToTime(hi + 1);
    return applied && start === applied.startTime && end === applied.endTime ? { startTime: null, endTime: null } : { startTime: start, endTime: end };
  };
  const sorted = (list: OccurrenceDraft[]) => [...list].sort((a, b) => a.occurrenceDate.localeCompare(b.occurrenceDate));

  const toggle = (date: string) => {
    const o = byDate.get(date);
    if (!o) return;
    if (o.source === 'MANUAL') onOccurrencesChange(occurrences.filter((x) => x.occurrenceDate !== date));
    else onOccurrencesChange(occurrences.map((x) => (x.occurrenceDate === date ? { ...x, status: x.status === 'EXCLUDED' ? 'PLANNED' : 'EXCLUDED' } : x)));
  };

  const addSession = (date: string, lo: number, hi: number) => {
    if (!inSeries(date)) {
      toast.info('Extra sessions must be between the start and end date of the rule. Change the rule to extend it.');
      return;
    }
    const existing = byDate.get(date);
    if (existing && !(existing.source === 'RULE' && existing.status === 'EXCLUDED')) {
      toast.info('This day already has a session: drag it to change its time.');
      return;
    }
    const times = timesFor(lo, hi);
    if (existing) {
      // An excluded rule date comes back with the new time.
      onOccurrencesChange(occurrences.map((x) => (x.occurrenceDate === date ? { ...x, status: 'PLANNED', ...times } : x)));
    } else {
      onOccurrencesChange(sorted([...occurrences, { occurrenceDate: date, source: 'MANUAL', status: 'PLANNED', ...times }]));
    }
  };

  const moveSession = (from: string, to: string, lo: number, dur: number) => {
    const src = byDate.get(from);
    if (!src) return;
    const hi = Math.min(47, lo + dur - 1);
    const times = timesFor(lo, hi);
    if (from === to) {
      onOccurrencesChange(occurrences.map((x) => (x.occurrenceDate === from ? { ...x, ...times } : x)));
      return;
    }
    if (!inSeries(to)) {
      toast.info('A session can only move to a day between the start and end date of the rule.');
      return;
    }
    const target = byDate.get(to);
    if (target && !(target.source === 'RULE' && target.status === 'EXCLUDED')) {
      toast.info('That day already has a session.');
      return;
    }
    // The old day: a rule date is excluded (it must stay in the list), an extra date disappears.
    let next =
      src.source === 'RULE'
        ? occurrences.map((x) => (x.occurrenceDate === from ? { ...x, status: 'EXCLUDED' as const, startTime: null, endTime: null } : x))
        : occurrences.filter((x) => x.occurrenceDate !== from);
    // The new day: an excluded rule date comes back, otherwise an extra date is added.
    next = target
      ? next.map((x) => (x.occurrenceDate === to ? { ...x, status: 'PLANNED' as const, ...times } : x))
      : [...next, { occurrenceDate: to, source: 'MANUAL' as const, status: 'PLANNED' as const, ...times }];
    onOccurrencesChange(sorted(next));
    toast.success(`Session moved from ${from} to ${to}.`);
  };

  // ── Drag ──
  const [drag, setDrag] = useState<Drag | null>(null);
  const [hover, setHover] = useState<{ date: string; slot: number } | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const getSlotFromY = (clientY: number): number => {
    const el = gridRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    return Math.max(0, Math.min(47, Math.floor((clientY - rect.top + el.scrollTop) / SLOT_H)));
  };

  useEffect(() => {
    if (gridRef.current) gridRef.current.scrollTop = Math.max(0, ruleLo - 2) * SLOT_H;
  }, [showCalendar]);

  const onDayMouseDown = (date: string, e: React.MouseEvent) => {
    if (readOnly || e.button !== 0) return;
    e.preventDefault();
    const slot = getSlotFromY(e.clientY);
    setDrag({ kind: 'create', date, anchor: slot, lo: slot, hi: slot, moved: false });
  };
  const onBlockMouseDown = (date: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (readOnly || e.button !== 0) return;
    e.preventDefault();
    const o = byDate.get(date)!;
    const { lo, hi } = slotsOf(o);
    const slot = getSlotFromY(e.clientY);
    setDrag({ kind: 'move', from: date, dur: hi - lo + 1, offset: slot - lo, date, lo, moved: false });
  };
  const onDayMouseMove = (date: string, e: React.MouseEvent) => {
    const slot = getSlotFromY(e.clientY);
    setHover({ date, slot });
    setDrag((d) => {
      if (!d) return d;
      if (d.kind === 'create') {
        if (d.date !== date) return d;
        return { ...d, lo: Math.min(d.anchor, slot), hi: Math.max(d.anchor, slot), moved: d.moved || slot !== d.anchor };
      }
      const lo = Math.max(0, Math.min(48 - d.dur, slot - d.offset));
      return { ...d, date, lo, moved: d.moved || date !== d.from || lo !== d.lo };
    });
  };

  useEffect(() => {
    if (!drag) return;
    const onUp = () => {
      const d = drag;
      setDrag(null);
      if (d.kind === 'create') addSession(d.date, d.lo, d.moved ? d.hi : d.lo + ruleDur - 1);
      else if (!d.moved) toggle(d.from);
      else moveSession(d.from, d.date, d.lo, d.dur);
    };
    window.addEventListener('mouseup', onUp);
    return () => window.removeEventListener('mouseup', onUp);
  }, [drag, occurrences, applied]);

  const weekDays = getWeekDays(currentDate);
  const displayDays =
    viewMode === 'week'
      ? weekDays
      : [{ dateObj: currentDate, label: ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][currentDate.getDay()], date: currentDate.getDate(), isToday: currentDate.toDateString() === new Date().toDateString() }];
  const miniCalendarDays = getMiniCalendarDays(miniDate.getFullYear(), miniDate.getMonth());
  const months = useMemo(() => {
    const map = new Map<string, OccurrenceDraft[]>();
    for (const o of occurrences) map.set(o.occurrenceDate.slice(0, 7), [...(map.get(o.occurrenceDate.slice(0, 7)) ?? []), o]);
    return [...map.entries()];
  }, [occurrences]);

  const inputCls =
    'w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-[13px] focus:outline-none focus:ring-2 focus:ring-[#103633]/30 focus:border-[#103633] disabled:bg-[#F7FAFA]';

  return (
    <Section
      number={2}
      title="Event Schedule & Recurrence Rule"
      action={
        applied && !readOnly ? (
          <button
            type="button"
            onClick={() => {
              onReset();
              setForm(emptyForm(range));
            }}
            className="flex items-center gap-1 px-2.5 py-1.5 text-[12px] text-[#718096] hover:text-red-500 rounded-md transition-colors"
          >
            <RotateCcw size={12} />
            Reset
          </button>
        ) : undefined
      }
    >
      {/* ── Step 1: the rule ── */}
      <div className="rounded-xl border border-[#E2E8F0] bg-[#FAFCFC] p-4 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#4A5568]">Step 1 · Rule</span>
            <div className="flex gap-2">
              {(['ONCE', 'WEEKLY', 'MONTHLY'] as EventFrequency[]).map((f) => (
                <button
                  key={f}
                  type="button"
                  disabled={readOnly}
                  onClick={() => setF({ frequency: f, endDate: f === 'ONCE' ? form.startDate : form.endDate })}
                  className={cn(
                    'px-3.5 py-1.5 rounded-full text-[12px] font-semibold border transition-all',
                    form.frequency === f ? 'bg-[#103633] text-white border-[#103633]' : 'bg-white text-[#718096] border-[#E2E8F0] hover:border-[#103633] hover:text-[#103633]',
                  )}
                >
                  {FREQ_LABELS[f]}
                </button>
              ))}
            </div>
          </div>
          {applied && !dirty && (
            <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[#2F855A]">
              <Check size={13} strokeWidth={3} /> Applied
            </span>
          )}
        </div>

        <div className={cn('grid gap-3', isOnce ? 'grid-cols-3' : 'grid-cols-4')}>
          <div>
            <Label required>{isOnce ? 'Date' : 'Start date'}</Label>
            <input
              type="date"
              min={range.min}
              max={range.max}
              disabled={readOnly}
              value={form.startDate}
              onChange={(e) => {
                const v = e.target.value;
                const d = v ? parseDateStr(v) : null;
                setF({
                  startDate: v,
                  endDate: isOnce || (form.endDate && form.endDate < v) ? v : form.endDate,
                  ...(d && !applied ? { byWeekdays: form.byWeekdays.size ? form.byWeekdays : new Set([isoWeekday(d)]), byMonthDay: d.getDate() } : {}),
                });
              }}
              className={inputCls}
            />
          </div>
          {!isOnce && (
            <div>
              <Label required>End date</Label>
              <input type="date" min={form.startDate || range.min} max={range.max} disabled={readOnly} value={form.endDate} onChange={(e) => setF({ endDate: e.target.value })} className={inputCls} />
              {!readOnly && (
                <button type="button" onClick={() => setF({ endDate: range.max })} className="mt-1 text-[11px] font-semibold text-[#103633] hover:underline">
                  Until the end of {range.max.slice(0, 4)}
                </button>
              )}
            </div>
          )}
          <div>
            <Label required>Start time</Label>
            <input type="time" step={300} disabled={readOnly} value={form.startTime} onChange={(e) => setF({ startTime: e.target.value })} className={inputCls} />
          </div>
          <div>
            <Label required>End time</Label>
            <input type="time" step={300} disabled={readOnly} value={form.endTime} onChange={(e) => setF({ endTime: e.target.value })} className={inputCls} />
          </div>
        </div>

        {!isOnce && (
          <div className="flex items-start gap-8 flex-wrap">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#718096] mb-2">Repeat every</div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={12}
                  disabled={readOnly}
                  value={form.interval}
                  onChange={(e) => setF({ interval: Math.max(1, Math.min(12, Number(e.target.value) || 1)) })}
                  className="w-16 rounded-md border border-[#E2E8F0] bg-white px-2 py-1.5 text-[13px] text-center focus:outline-none focus:border-[#103633]"
                />
                <span className="text-[13px] text-[#718096]">
                  {form.frequency === 'WEEKLY' ? 'week' : 'month'}
                  {form.interval > 1 ? 's' : ''}
                </span>
              </div>
            </div>
            {form.frequency === 'WEEKLY' && (
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#718096] mb-2">On</div>
                <div className="flex gap-1.5">
                  {WEEKDAYS.map((d, i) => {
                    const day = i + 1;
                    const on = form.byWeekdays.has(day);
                    return (
                      <button
                        key={d}
                        type="button"
                        title={d}
                        disabled={readOnly}
                        onClick={() => {
                          const next = new Set(form.byWeekdays);
                          if (on) next.delete(day);
                          else next.add(day);
                          setF({ byWeekdays: next });
                        }}
                        className={cn(
                          'w-9 h-9 rounded-full text-[12px] font-semibold border transition-all',
                          on ? 'bg-[#103633] text-white border-[#103633]' : 'bg-white text-[#718096] border-[#E2E8F0] hover:border-[#103633] hover:text-[#103633]',
                        )}
                      >
                        {d.slice(0, 2)}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            {form.frequency === 'MONTHLY' && (
              <div className="flex flex-col gap-2">
                <label className="flex items-center gap-2 text-[13px] text-[#4A5568]">
                  <input type="radio" disabled={readOnly} checked={form.monthlyMode === 'DAY_OF_MONTH'} onChange={() => setF({ monthlyMode: 'DAY_OF_MONTH' })} />
                  On day
                  <input
                    type="number"
                    min={1}
                    max={31}
                    value={form.byMonthDay}
                    disabled={readOnly || form.monthlyMode !== 'DAY_OF_MONTH'}
                    onChange={(e) => setF({ byMonthDay: Math.max(1, Math.min(31, Number(e.target.value) || 1)) })}
                    className="w-16 rounded-md border border-[#E2E8F0] bg-white px-2 py-1 text-[13px] text-center disabled:opacity-50"
                  />
                  of each month
                  {form.monthlyMode === 'DAY_OF_MONTH' && form.byMonthDay > 28 && (
                    <span className="text-[11px] text-[#B7791F]">(months without day {form.byMonthDay} are skipped)</span>
                  )}
                </label>
                <label className="flex items-center gap-2 text-[13px] text-[#4A5568]">
                  <input type="radio" disabled={readOnly} checked={form.monthlyMode === 'NTH_WEEKDAY'} onChange={() => setF({ monthlyMode: 'NTH_WEEKDAY' })} />
                  On the
                  <select
                    value={form.bySetPos}
                    disabled={readOnly || form.monthlyMode !== 'NTH_WEEKDAY'}
                    onChange={(e) => setF({ bySetPos: Number(e.target.value) })}
                    className="rounded-md border border-[#E2E8F0] bg-white px-2 py-1 text-[13px] disabled:opacity-50"
                  >
                    {[1, 2, 3, 4, -1].map((p) => (
                      <option key={p} value={p}>
                        {SET_POS_LABEL[p]}
                      </option>
                    ))}
                  </select>
                  <select
                    value={form.byWeekday}
                    disabled={readOnly || form.monthlyMode !== 'NTH_WEEKDAY'}
                    onChange={(e) => setF({ byWeekday: Number(e.target.value) })}
                    className="rounded-md border border-[#E2E8F0] bg-white px-2 py-1 text-[13px] disabled:opacity-50"
                  >
                    {WEEKDAYS.map((d, i) => (
                      <option key={d} value={i + 1}>
                        {d}
                      </option>
                    ))}
                  </select>
                  of each month
                </label>
              </div>
            )}
          </div>
        )}

        {/* Preview + apply */}
        <div className="flex items-center justify-between gap-3 rounded-lg border border-[#EDF2F7] bg-white px-3 py-2.5 text-[12px]">
          {errors.length > 0 ? (
            <span className="text-[#C53030]">{errors[0]}</span>
          ) : (
            <span className="flex items-center gap-2 text-[#103633] font-medium">
              <Clock size={14} className="shrink-0" />
              {describeSchedule(formToApplied(form))}
              {!isOnce && (
                <>
                  {' · '}
                  <strong>{previewDates.length}</strong> sessions
                </>
              )}
            </span>
          )}
          {!isOnce && !readOnly && (
            <button
              type="button"
              onClick={applyRule}
              disabled={errors.length > 0 || !dirty}
              className="flex items-center gap-1.5 px-4 py-1.5 text-[12px] font-bold text-white bg-[#103633] rounded-md hover:bg-[#164844] disabled:bg-[#A0AEC0] disabled:cursor-not-allowed shrink-0"
            >
              <Check size={13} /> {applied && applied.schedule.frequency !== 'ONCE' ? 'Re-apply rule' : 'Apply rule'}
            </button>
          )}
        </div>
        {applied && dirty && !isOnce && applied.schedule.frequency !== 'ONCE' && (
          <p className="-mt-2 text-[11px] text-[#B7791F]">
            The rule changed: click “Re-apply rule” to regenerate the sessions (excluded, moved and extra sessions are kept when they still fit).
          </p>
        )}
      </div>

      {/* ── Step 2: the calendar (recurring events only) ── */}
      {showCalendar && (
        <div className="mt-4 rounded-xl border border-[#dadce0] bg-white overflow-hidden shadow-xs">
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#dadce0] bg-[#FAFBFC]">
            <div className="flex items-center gap-3">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#4A5568]">Step 2 · Sessions</span>
              <span className="text-[14px] font-bold text-[#3c4043] tracking-tight">{formatHeaderTitle(currentDate, viewMode)}</span>
              <div className="flex items-center border border-[#dadce0] rounded-md bg-white overflow-hidden shadow-2xs">
                <button type="button" onClick={() => shiftBy(viewMode === 'week' ? -7 : -1)} className="p-1 hover:bg-[#F1F3F4] text-[#5f6368]">
                  <ChevronLeft size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => goTo(parseDateStr(applied!.schedule.startDate))}
                  className="px-2.5 py-0.5 text-[11px] font-semibold text-[#3c4043] border-x border-[#dadce0] hover:bg-[#F1F3F4]"
                >
                  First session
                </button>
                <button type="button" onClick={() => shiftBy(viewMode === 'week' ? 7 : 1)} className="p-1 hover:bg-[#F1F3F4] text-[#5f6368]">
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-2 text-[11px] font-semibold">
                <span className="rounded bg-[#103633] text-white px-2 py-0.5">{plannedCount} sessions</span>
                {excludedCount > 0 && <span className="rounded border border-[#CBD5E0] bg-white text-[#718096] px-2 py-0.5">{excludedCount} excluded</span>}
                {manualCount > 0 && <span className="rounded border border-[#90CDF4] bg-[#EBF8FF] text-[#2B6CB0] px-2 py-0.5">{manualCount} extra</span>}
                {movedCount > 0 && <span className="rounded border border-[#FBD38D] bg-[#FFFAF0] text-[#9C4221] px-2 py-0.5">{movedCount} re-timed</span>}
              </span>
              <div className="flex items-center border border-[#dadce0] rounded-md overflow-hidden bg-white shadow-2xs">
                {(['week', 'day'] as const).map((m, i) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setViewMode(m)}
                    className={cn(
                      'px-3 py-1 text-[11px] font-semibold transition-all capitalize',
                      i > 0 && 'border-l border-[#dadce0]',
                      viewMode === m ? 'bg-[#103633] text-white shadow-xs' : 'text-[#5f6368] hover:bg-[#F1F3F4]',
                    )}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex">
            {/* Mini calendar + help */}
            <div className="w-[230px] flex-shrink-0 border-r border-[#dadce0] bg-white p-3.5 flex flex-col gap-4 select-none">
              <div>
                <div className="flex items-center justify-between mb-2 px-1">
                  <span className="text-[13px] font-bold text-[#3c4043]">{miniDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</span>
                  <div className="flex items-center gap-0.5">
                    <button type="button" onClick={() => shiftMonths(-1)} className="p-1 text-[#5f6368] hover:bg-[#F1F3F4] rounded-full">
                      <ChevronLeft size={14} />
                    </button>
                    <button type="button" onClick={() => shiftMonths(1)} className="p-1 text-[#5f6368] hover:bg-[#F1F3F4] rounded-full">
                      <ChevronRight size={14} />
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-7 text-center mb-1">
                  {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
                    <span key={i} className="text-[10px] font-medium text-[#70757a] py-1">
                      {d}
                    </span>
                  ))}
                </div>
                <div className="grid grid-cols-7 text-center gap-y-1">
                  {miniCalendarDays.map((item, idx) => {
                    const ds = toDateStr(item.dateObj);
                    const occ = byDate.get(ds);
                    const selected = item.dateObj.toDateString() === currentDate.toDateString();
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => goTo(new Date(item.dateObj))}
                        className={cn(
                          'relative w-6 h-6 mx-auto rounded-full text-[11px] flex items-center justify-center transition-all',
                          selected
                            ? 'bg-[#103633] text-white font-bold shadow-xs scale-105'
                            : !inSeries(ds)
                              ? 'text-[#CBD5E0]'
                              : item.isCurrentMonth
                                ? 'text-[#3c4043] hover:bg-[#F1F3F4] hover:text-[#103633]'
                                : 'text-[#9aa0a6] hover:bg-[#F1F3F4]',
                        )}
                      >
                        {item.day}
                        {occ && (
                          <span
                            className={cn(
                              'absolute -bottom-0.5 left-1/2 -translate-x-1/2 size-1 rounded-full',
                              selected ? 'bg-white' : occ.status === 'EXCLUDED' ? 'bg-[#E53E3E]' : occ.source === 'MANUAL' ? 'bg-[#3182CE]' : 'bg-[#103633]',
                            )}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="flex flex-col gap-1.5 text-[11px] text-[#5f6368] border-t border-[#F1F3F4] pt-3">
                <span className="flex items-center gap-2">
                  <span className="size-2.5 rounded-sm bg-[#103633]" /> Session from the rule
                </span>
                <span className="flex items-center gap-2">
                  <span className="size-2.5 rounded-sm bg-[#3182CE]" /> Extra session
                </span>
                <span className="flex items-center gap-2">
                  <span className="size-2.5 rounded-sm border border-dashed border-[#A0AEC0] bg-[#F7FAFA]" /> Excluded
                </span>
                <span className="flex items-center gap-2">
                  <span className="size-2.5 rounded-sm bg-[#EDF2F7]" /> Outside the rule dates
                </span>
              </div>
              {!readOnly && (
                <ul className="flex flex-col gap-1.5 text-[11px] leading-relaxed text-[#70757a] border-t border-[#F1F3F4] pt-3">
                  <li>
                    <strong className="text-[#3c4043]">Drag</strong> on an empty day to add an extra session.
                  </li>
                  <li>
                    <strong className="text-[#3c4043]">Drag a session</strong> to move it to another time or day.
                  </li>
                  <li>
                    <strong className="text-[#3c4043]">Click a session</strong> to exclude / restore it (an extra one is removed).
                  </li>
                </ul>
              )}
            </div>

            {/* Week / day grid */}
            <div className="flex-1 flex flex-col min-w-0 bg-white select-none">
              <div className="flex border-b border-[#dadce0] bg-white flex-shrink-0">
                <div className="w-16 flex-shrink-0 flex items-center justify-center border-r border-[#dadce0] text-[10px] text-[#70757a] font-mono">GMT+07</div>
                <div className={cn('flex-1 grid divide-x divide-[#dadce0]', viewMode === 'week' ? 'grid-cols-7' : 'grid-cols-1')}>
                  {displayDays.map((d) => (
                    <div key={toDateStr(d.dateObj)} className={cn('py-2 px-3 text-center', !inSeries(toDateStr(d.dateObj)) && 'bg-[#F7F8F9]')}>
                      <div className="text-[11px] font-medium text-[#70757a] tracking-wider uppercase">{d.label}</div>
                      <div
                        className={cn(
                          'text-[24px] font-normal leading-tight mt-0.5 inline-flex items-center justify-center',
                          d.isToday && 'w-8 h-8 rounded-full bg-[#1A73E8] text-white mx-auto font-medium',
                        )}
                      >
                        {d.date}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div
                ref={gridRef}
                className="overflow-y-auto relative h-[520px] bg-white"
                style={{ cursor: readOnly ? 'default' : drag?.kind === 'move' ? 'grabbing' : drag ? 'ns-resize' : 'crosshair' }}
              >
                <div className="flex" style={{ height: 48 * SLOT_H }}>
                  <div className="w-16 flex-shrink-0 border-r border-[#dadce0] bg-white">
                    {Array.from({ length: 24 }, (_, h) => (
                      <div key={h} style={{ height: SLOT_H * 2 }} className="border-b border-[#F1F3F4] pr-2 text-right text-[10px] text-[#70757a] font-mono flex items-start justify-end pt-0.5">
                        {h === 0 ? '' : getHourLabel(h)}
                      </div>
                    ))}
                  </div>

                  <div className={cn('flex-1 grid divide-x divide-[#dadce0] relative', viewMode === 'week' ? 'grid-cols-7' : 'grid-cols-1')}>
                    {displayDays.map((calDay) => {
                      const ds = toDateStr(calDay.dateObj);
                      const occ = byDate.get(ds);
                      const outside = !inSeries(ds);
                      const creating = drag?.kind === 'create' && drag.date === ds;
                      const moveGhost = drag?.kind === 'move' && drag.moved && drag.date === ds;
                      const beingMoved = drag?.kind === 'move' && drag.moved && drag.from === ds;
                      return (
                        <div
                          key={ds}
                          className={cn('relative flex flex-col', outside && 'bg-[#F7F8F9]')}
                          onMouseDown={(e) => onDayMouseDown(ds, e)}
                          onMouseMove={(e) => onDayMouseMove(ds, e)}
                          onMouseLeave={() => setHover(null)}
                        >
                          {Array.from({ length: 48 }, (_, slotIdx) => (
                            <div
                              key={slotIdx}
                              style={{ height: SLOT_H }}
                              className={cn(
                                'border-b transition-colors',
                                slotIdx % 2 === 1 ? 'border-[#E2E8F0]' : 'border-[#F1F3F4]',
                                !outside && !readOnly && !drag && hover?.date === ds && hover.slot === slotIdx && 'bg-[#EEF5F4]/60',
                              )}
                            />
                          ))}

                          {/* New session being drawn */}
                          {creating && (
                            <div
                              style={{ top: drag.lo * SLOT_H, height: ((drag.moved ? drag.hi : drag.lo + ruleDur - 1) - drag.lo + 1) * SLOT_H }}
                              className="absolute left-1 right-1 rounded-md bg-[#3182CE]/20 border-2 border-[#3182CE] text-[#2B6CB0] px-2 py-1 z-20 overflow-hidden pointer-events-none"
                            >
                              <div className="text-[11px] font-bold truncate">
                                {slotToTime(drag.lo)} – {slotToTime((drag.moved ? drag.hi : drag.lo + ruleDur - 1) + 1)}
                              </div>
                              <div className="text-[10px] font-medium opacity-80">New session</div>
                            </div>
                          )}

                          {/* Session moved here (preview) */}
                          {moveGhost && (
                            <div
                              style={{ top: drag.lo * SLOT_H, height: drag.dur * SLOT_H }}
                              className="absolute left-1 right-1 rounded-md bg-[#103633]/25 border-2 border-dashed border-[#103633] text-[#103633] px-2 py-1 z-30 overflow-hidden pointer-events-none"
                            >
                              <div className="text-[11px] font-bold truncate">
                                {slotToTime(drag.lo)} – {slotToTime(drag.lo + drag.dur)}
                              </div>
                              <div className="text-[10px] font-medium opacity-80">Move here</div>
                            </div>
                          )}

                          {/* The session of this day */}
                          {occ &&
                            (() => {
                              const { lo, hi, start, end } = slotsOf(occ);
                              const manual = occ.source === 'MANUAL';
                              const excluded = occ.status === 'EXCLUDED';
                              const retimed = !manual && !excluded && Boolean(occ.startTime);
                              return (
                                <div
                                  style={{ top: lo * SLOT_H, height: (hi - lo + 1) * SLOT_H }}
                                  onMouseDown={(e) => (excluded ? (e.stopPropagation(), !readOnly && e.button === 0 && toggle(ds)) : onBlockMouseDown(ds, e))}
                                  title={
                                    readOnly
                                      ? undefined
                                      : excluded
                                        ? 'Excluded — click to bring it back'
                                        : manual
                                          ? 'Extra session — drag to move, click to remove'
                                          : 'Drag to move, click to exclude'
                                  }
                                  className={cn(
                                    'absolute left-1 right-1 rounded-md px-2.5 py-1.5 z-20 flex flex-col justify-start overflow-hidden transition-opacity',
                                    drag && 'pointer-events-none',
                                    beingMoved && 'opacity-30',
                                    !readOnly && (excluded ? 'cursor-pointer' : 'cursor-grab'),
                                    excluded
                                      ? 'border-2 border-dashed border-[#A0AEC0] bg-[#F7FAFA] text-[#A0AEC0]'
                                      : manual
                                        ? 'bg-[#3182CE] text-white shadow-md hover:bg-[#2B6CB0]'
                                        : 'bg-[#103633] text-white shadow-md hover:bg-[#164844]',
                                  )}
                                >
                                  <div className="flex items-center justify-between gap-1">
                                    <span className={cn('text-[11px] font-bold truncate leading-tight', excluded && 'line-through')}>
                                      {start} – {end}
                                    </span>
                                    {excluded ? <X size={10} /> : manual ? <Plus size={10} /> : <Repeat size={10} className="opacity-80" />}
                                  </div>
                                  <div className="text-[10px] font-medium truncate mt-0.5 opacity-80">
                                    {excluded ? 'Excluded' : manual ? 'Extra session' : retimed ? 'Rule session · re-timed' : 'Rule session'}
                                  </div>
                                </div>
                              );
                            })()}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Dates month by month */}
          {occurrences.length > 0 && (
            <div className="border-t border-[#dadce0] bg-[#FAFBFC] px-4 py-3">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#5f6368]">All dates ({plannedCount} sessions)</span>
                {!readOnly && <span className="text-[11px] text-[#70757a]">Click a date to exclude / restore it; double-click to show it on the calendar</span>}
              </div>
              <div className="flex flex-col gap-1.5 max-h-40 overflow-y-auto pr-1">
                {months.map(([key, list]) => (
                  <div key={key} className="flex items-start gap-3">
                    <span className="w-20 shrink-0 pt-1 text-[11px] font-semibold text-[#3c4043]">
                      {parseDateStr(`${key}-01`).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {list.map((o) => {
                        const d = parseDateStr(o.occurrenceDate);
                        const manual = o.source === 'MANUAL';
                        return (
                          <button
                            key={o.occurrenceDate}
                            type="button"
                            disabled={readOnly}
                            onClick={() => toggle(o.occurrenceDate)}
                            onDoubleClick={() => goTo(d)}
                            title={`${o.occurrenceDate}${o.startTime ? ` · ${hhmm(o.startTime)}–${hhmm(o.endTime)}` : ''}`}
                            className={cn(
                              'px-2 py-0.5 rounded text-[11px] font-semibold border transition-colors',
                              o.status === 'EXCLUDED'
                                ? 'border-dashed border-[#CBD5E0] text-[#A0AEC0] line-through bg-white'
                                : manual
                                  ? 'border-[#90CDF4] bg-[#EBF8FF] text-[#2B6CB0]'
                                  : o.startTime
                                    ? 'border-[#FBD38D] bg-[#FFFAF0] text-[#9C4221]'
                                    : 'border-[#A8CEC9] bg-[#EEF5F4] text-[#103633]',
                              !readOnly && 'hover:border-[#103633] cursor-pointer',
                            )}
                          >
                            {WEEKDAYS[isoWeekday(d) - 1]} {d.getDate()}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </Section>
  );
}

// ─── Section 3: Agenda Items ──────────────────────────────────────────────────

function AgendaSection({
  items,
  onChange,
}: {
  items: AgendaItem[];
  onChange: (items: AgendaItem[]) => void;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);

  const addItem = () => {
    const newItem: AgendaItem = {
      id: `new-${Date.now()}`,
      timeStart: '',
      timeEnd: '',
      activity: '',
      description: '',
    };
    onChange([...items, newItem]);
    setEditingId(newItem.id);
  };

  const removeItem = (id: string) => {
    onChange(items.filter((i) => i.id !== id));
  };

  const updateItem = (id: string, field: keyof AgendaItem, value: string) => {
    onChange(
      items.map((i) => (i.id === id ? { ...i, [field]: value } : i)),
    );
  };

  return (
    <Section
      number={3}
      title="Agenda Items & Activity Breakdown"
      action={
        <button
          type="button"
          onClick={addItem}
          className="flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-semibold text-white bg-[#103633] rounded-md hover:bg-[#164844] transition-colors"
        >
          <Plus size={13} />
          Add Agenda Item
        </button>
      }
    >
      {/* Table header */}
      <div className="grid grid-cols-[28px_1fr_1fr_2fr_80px] gap-3 px-3 py-2 bg-[#F7FAFA] rounded-md border border-[#EDF2F7] mb-1">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#718096]">#</span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#718096]">Time Slot</span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#718096]">Agenda Activity</span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#718096]">Description &amp; Operational Notes</span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#718096] text-right">Actions</span>
      </div>

      <div className="divide-y divide-[#EDF2F7]">
        {items.map((item, idx) => (
          <div key={item.id} className="grid grid-cols-[28px_1fr_1fr_2fr_80px] gap-3 px-3 py-3 items-start hover:bg-[#F7FAFA] transition-colors group">
            {/* # */}
            <div className="flex items-center gap-1 pt-0.5">
              <GripVertical size={13} className="text-[#CBD5E0] opacity-0 group-hover:opacity-100 transition-opacity cursor-grab" />
              <span className="text-[11px] font-mono text-[#718096]">
                {String(idx + 1).padStart(2, '0')}
              </span>
            </div>

            {/* Time Slot */}
            {editingId === item.id ? (
              <div className="flex items-center gap-1">
                <input
                  type="time"
                  value={item.timeStart}
                  onChange={(e) => updateItem(item.id, 'timeStart', e.target.value)}
                  className="w-24 rounded border border-[#E2E8F0] px-2 py-1 text-[12px] focus:outline-none focus:border-[#103633]"
                />
                <span className="text-[#718096]">–</span>
                <input
                  type="time"
                  value={item.timeEnd}
                  onChange={(e) => updateItem(item.id, 'timeEnd', e.target.value)}
                  className="w-24 rounded border border-[#E2E8F0] px-2 py-1 text-[12px] focus:outline-none focus:border-[#103633]"
                />
              </div>
            ) : (
              <span className="text-[13px] font-mono text-[#434847] pt-0.5">
                {item.timeStart && item.timeEnd
                  ? `${item.timeStart} – ${item.timeEnd}`
                  : '—'}
              </span>
            )}

            {/* Activity */}
            {editingId === item.id ? (
              <input
                value={item.activity}
                onChange={(e) => updateItem(item.id, 'activity', e.target.value)}
                placeholder="Activity name…"
                className="rounded border border-[#E2E8F0] px-2 py-1 text-[13px] focus:outline-none focus:border-[#103633] w-full"
              />
            ) : (
              <span className="text-[13px] font-semibold text-[#181c1e] pt-0.5">
                {item.activity || '—'}
              </span>
            )}

            {/* Description */}
            {editingId === item.id ? (
              <textarea
                value={item.description}
                onChange={(e) => updateItem(item.id, 'description', e.target.value)}
                placeholder="Operational notes…"
                rows={2}
                className="rounded border border-[#E2E8F0] px-2 py-1 text-[12px] focus:outline-none focus:border-[#103633] w-full resize-none"
              />
            ) : (
              <span className="text-[12px] text-[#718096] leading-relaxed pt-0.5">
                {item.description || '—'}
              </span>
            )}

            {/* Actions */}
            <div className="flex items-center gap-1.5 justify-end pt-0.5">
              <button
                type="button"
                onClick={() => setEditingId(editingId === item.id ? null : item.id)}
                className="p-1.5 rounded text-[#718096] hover:text-[#103633] hover:bg-[#EEF5F4] transition-colors"
              >
                <Pencil size={13} />
              </button>
              <button
                type="button"
                onClick={() => removeItem(item.id)}
                className="p-1.5 rounded text-[#718096] hover:text-red-500 hover:bg-red-50 transition-colors"
              >
                <Trash2 size={13} />
              </button>
            </div>
          </div>
        ))}

        {items.length === 0 && (
          <div className="py-8 text-center text-[13px] text-[#A0AEC0]">
            No agenda items yet. Click "Add Agenda Item" to get started.
          </div>
        )}
      </div>
    </Section>
  );
}

// ─── Section 4: Contributors ──────────────────────────────────────────────────

const COLORS = ['#103633', '#416561', '#0070BB', '#d69e2e', '#e53e3e', '#6B46C1'];

// ─── Section 5: Vendors & Suppliers ──────────────────────────────────────────

/** Vendors chosen for the event. The budget items of the event pick their vendor among these. */
function VendorsSection({
  vendorIds,
  onChange,
  vendors,
  usedIds,
  readOnly,
}: {
  vendorIds: string[];
  onChange: (ids: string[]) => void;
  /** vendors the user can see (own club + shared) */
  vendors: Vendor[];
  /** vendors used by a budget item of the event: they cannot be removed here */
  usedIds: Set<string>;
  readOnly: boolean;
}) {
  const byId = new Map(vendors.map((v) => [v.id, v]));
  return (
    <Section number={5} title="Vendors & Suppliers">
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {vendorIds.map((id) => {
            const v = byId.get(id);
            const used = usedIds.has(id);
            return (
              <div key={id} className="group flex items-center gap-2.5 rounded-lg border border-[#EDF2F7] bg-[#F7FAFA] px-3 py-2">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#EEF5F4] text-[#103633]">
                  <Store size={14} />
                </span>
                <span className="min-w-0">
                  <span className="block max-w-[220px] truncate text-[13px] font-semibold text-[#181c1e]">{v?.name ?? 'Vendor'}</span>
                  {(v?.contactName || v?.phone) && (
                    <span className="block max-w-[220px] truncate text-[11px] text-[#718096]">{[v.contactName, v.phone].filter(Boolean).join(' · ')}</span>
                  )}
                </span>
                {!readOnly &&
                  (used ? (
                    <span title="Used by a budget item of this event: change those items first" className="ml-1 text-[#A0AEC0]">
                      <Lock size={12} />
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onChange(vendorIds.filter((x) => x !== id))}
                      className="ml-1 text-[#CBD5E0] opacity-0 transition-colors hover:text-red-400 group-hover:opacity-100"
                      title="Remove from this event"
                    >
                      <X size={13} />
                    </button>
                  ))}
              </div>
            );
          })}
          {!readOnly && (
            <VendorSelect
              value=""
              addedIds={vendorIds}
              allowNone={false}
              placeholder="+ Add vendor"
              emptyHint="Your club has no vendor yet: add a new one."
              onChange={(id) => id && onChange([...vendorIds, id])}
              className="w-56"
            />
          )}
          {vendorIds.length === 0 && readOnly && <p className="text-[13px] text-[#A0AEC0]">No vendor for this event.</p>}
        </div>
        <p className="text-[11px] text-[#718096]">
          The budget items of this event pick their vendor from this list. Only vendors of your club are shown; a new one can be added from the
          list.
        </p>
      </div>
    </Section>
  );
}

function ContributorsSection({
  contributors,
  onChange,
  clubMembers = [],
}: {
  contributors: Contributor[];
  onChange: (contributors: Contributor[]) => void;
  clubMembers?: ClubMember[];
}) {
  const [showAdd, setShowAdd] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [newResponsibility, setNewResponsibility] = useState('');

  // Only people of the club can be assigned (the server rejects anyone else), and each one only once.
  const assignable = clubMembers.filter(
    (m) => (m.roleName === 'CONTRIBUTOR' || m.roleName === 'CLUB_OWNER') && !contributors.some((c) => c.userId === m.id),
  );

  const addContributor = () => {
    const member = clubMembers.find((m) => m.id === selectedUserId);
    if (!member) return;

    const initials = member.name
      .split(' ')
      .slice(-2)
      .map((w: string) => w[0])
      .join('')
      .toUpperCase();
    const color = COLORS[contributors.length % COLORS.length];

    onChange([
      ...contributors,
      {
        id: member.id,
        userId: member.id,
        initials,
        name: member.name,
        role: member.roleName === 'CLUB_OWNER' ? 'Club owner' : 'Contributor',
        responsibility: newResponsibility.trim(),
        color,
      },
    ]);

    setSelectedUserId('');
    setNewResponsibility('');
    setShowAdd(false);
  };

  const removeContributor = (id: string) => {
    onChange(contributors.filter((c) => c.id !== id));
  };

  return (
    <Section
      number={4}
      title="Assign Contributors & Event Operations Team"
      action={
        <button
          type="button"
          onClick={() => setShowAdd(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-semibold text-[#103633] border border-[#103633] rounded-md hover:bg-[#EEF5F4] transition-colors"
        >
          <UserPlus size={13} />
          Assign Contributor
        </button>
      }
    >
      <div className="flex flex-wrap items-center gap-3">
        {contributors.map((c) => (
          <div
            key={c.id}
            className="flex items-center gap-2.5 px-3 py-2 rounded-lg border border-[#EDF2F7] bg-[#F7FAFA] group"
          >
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center text-white text-[11px] font-bold flex-shrink-0"
              style={{ backgroundColor: c.color }}
            >
              {c.initials}
            </div>
            <div className="min-w-0">
              <div className="text-[13px] font-semibold text-[#181c1e] truncate">{c.name}</div>
              <div className="text-[10px] font-semibold tracking-wider text-[#718096] uppercase">
                {c.role}
              </div>
              {c.responsibility && (
                <div className="text-[11px] text-[#4A5568] truncate max-w-[220px]" title={c.responsibility}>
                  {c.responsibility}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => removeContributor(c.id)}
              className="ml-1 text-[#CBD5E0] hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100"
            >
              <X size={13} />
            </button>
          </div>
        ))}

        {showAdd ? (
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-dashed border-[#103633] bg-[#EEF5F4] flex-wrap">
            {assignable.length > 0 ? (
              <select
                autoFocus
                value={selectedUserId}
                onChange={(e) => setSelectedUserId(e.target.value)}
                className="text-[12px] bg-white border border-[#CBD5E0] rounded px-2 py-1 outline-none"
              >
                <option value="">-- Select club member --</option>
                {assignable.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.email})
                  </option>
                ))}
              </select>
            ) : (
              <span className="text-[12px] text-[#718096]">
                {clubMembers.length === 0 ? 'No club members found.' : 'Every club member is already assigned.'}
              </span>
            )}
            <input
              placeholder="Responsibility…"
              value={newResponsibility}
              onChange={(e) => setNewResponsibility(e.target.value)}
              className="w-56 text-[12px] bg-transparent border-b border-[#103633] outline-none pb-0.5"
            />
            <button
              type="button"
              onClick={addContributor}
              disabled={!selectedUserId}
              className="text-[12px] font-semibold text-[#103633] hover:underline disabled:opacity-40 disabled:no-underline"
            >
              Add
            </button>
            <button
              type="button"
              onClick={() => {
                setShowAdd(false);
                setSelectedUserId('');
                setNewResponsibility('');
              }}
              className="text-[#718096] hover:text-red-400"
            >
              <X size={13} />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-dashed border-[#CBD5E0] text-[12px] text-[#718096] hover:border-[#103633] hover:text-[#103633] transition-colors"
          >
            <Plus size={13} />
            Assign Contributor
          </button>
        )}
      </div>
    </Section>
  );
}



// ─── Main Page ────────────────────────────────────────────────────────────────

/** Remount when the event changes (create → edit after the first save) so the form reloads from the server. */
export default function CreateEventPageRoute() {
  const { eventId } = useParams<{ eventId: string }>();
  return <CreateEventPage key={eventId ?? 'new'} />;
}

function CreateEventPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { eventId: routeEventId } = useParams<{ eventId: string }>();
  const isEdit = Boolean(routeEventId);
  const data = useEventEditorData(routeEventId);
  const saveInfo = useSaveEventInfo(data.owner.ownerBody);

  // Operation year of the plan: FY N happens from Jan 1 to Dec 31 of year N.
  const year = data.fiscalYear?.year ?? new Date().getFullYear() + 1;
  // An ad-hoc event cannot start before today
  const minDate = data.owner.minDate;
  const range = useMemo(() => ({ min: minDate && minDate > `${year}-01-01` ? minDate : `${year}-01-01`, max: `${year}-12-31` }), [year, minDate]);
  const isLocked = !data.canEdit;

  const [pageStep, setPageStep] = useState<'SETUP' | 'BREAKDOWN'>(searchParams.get('step') === 'budget' ? 'BREAKDOWN' : 'SETUP');
  const [hydrated, setHydrated] = useState(!isEdit);
  // Save of the budget step: the action lives in BudgetBreakdownView, the button in this header.
  const budgetSave = useRef<(() => Promise<void>) | null>(null);
  const [budgetSaving, setBudgetSaving] = useState(false);

  // Form state (kept while switching steps)
  const [basicInfo, setBasicInfo] = useState<BasicInfo>({ title: '', description: '', location: '', participants: '' });
  const [applied, setApplied] = useState<AppliedSchedule | null>(null);
  const [occurrences, setOccurrences] = useState<OccurrenceDraft[]>([]);
  const [agendaItems, setAgendaItems] = useState<AgendaItem[]>([]);
  const [contributors, setContributors] = useState<Contributor[]>([]);
  const [vendorIds, setVendorIds] = useState<string[]>([]);

  // Edit mode: fill the form once everything has loaded.
  useEffect(() => {
    if (!isEdit || hydrated || !data.loaded || !data.event) return;
    const event = data.event;
    setBasicInfo({
      title: event.title,
      description: event.description ?? '',
      location: event.location ?? '',
      participants: String(event.expectedParticipants),
    });
    setApplied({
      schedule: { frequency: event.frequency, recurrenceRule: event.recurrenceRule, startDate: event.startDate, endDate: event.endDate },
      startTime: event.startTime?.slice(0, 5) ?? '08:00',
      endTime: event.endTime?.slice(0, 5) ?? '10:00',
    });
    setOccurrences(
      data.occurrences
        .filter((o) => o.status === 'PLANNED' || o.status === 'EXCLUDED')
        .map((o) => ({
          occurrenceDate: o.occurrenceDate,
          source: o.source,
          status: o.status as OccurrenceDraft['status'],
          startTime: o.startTime,
          endTime: o.endTime,
          note: o.note,
        })),
    );
    setAgendaItems(
      data.agenda.map((a) => ({
        id: a.id,
        timeStart: a.startTime?.slice(0, 5) ?? '',
        timeEnd: a.endTime?.slice(0, 5) ?? '',
        activity: a.title,
        description: a.description ?? '',
      })),
    );
    setContributors(
      data.assignments.map((a, i) => {
        const member = data.members.find((m) => m.id === a.userId);
        const name = member?.name ?? 'Unknown member';
        return {
          id: a.id,
          assignmentId: a.id,
          userId: a.userId,
          initials: name.split(' ').slice(-2).map((w) => w[0]).join('').toUpperCase(),
          name,
          role: member?.roleName === 'CLUB_OWNER' ? 'Club owner' : 'Contributor',
          responsibility: a.responsibility ?? '',
          color: COLORS[i % COLORS.length],
        };
      }),
    );
    setVendorIds(data.eventVendors.map((v) => v.vendorId));
    setHydrated(true);
  }, [isEdit, hydrated, data.loaded, data.event, data.occurrences, data.agenda, data.assignments, data.eventVendors, data.members]);

  // Override <main> so this page can manage its own scroll
  useEffect(() => {
    const mainEl = document.querySelector('main');
    if (!mainEl) return;
    const prev = { overflow: mainEl.style.overflow, padding: mainEl.style.padding, display: mainEl.style.display, flexDirection: mainEl.style.flexDirection };
    mainEl.style.overflow = 'hidden';
    mainEl.style.padding = '0';
    mainEl.style.display = 'flex';
    mainEl.style.flexDirection = 'column';
    return () => {
      mainEl.style.overflow = prev.overflow;
      mainEl.style.padding = prev.padding;
      mainEl.style.display = prev.display;
      mainEl.style.flexDirection = prev.flexDirection;
    };
  }, []);

  const goToSetupPlan = () => navigate(data.owner.home);

  // Schedule: dates are generated in the browser and sent with the event.
  const applySchedule = (next: AppliedSchedule) => {
    setApplied(next);
    // Coming from a one-off date, nothing of the old list is kept (it would show up as an extra session).
    const fromOnce = !applied || applied.schedule.frequency === 'ONCE';
    setOccurrences((prev) => regenerateOccurrences(next.schedule, fromOnce ? [] : prev));
  };

  // Step 1 -> save -> step 2
  const handleContinueToBreakdown = async () => {
    if (isLocked) {
      setPageStep('BREAKDOWN');
      return;
    }
    if (!basicInfo.title.trim()) return void toast.error('Please enter the event title!');
    if (!basicInfo.location.trim()) return void toast.error('Please enter the location / venue!');
    const participants = Number(basicInfo.participants);
    if (!participants || participants <= 0) return void toast.error('Expected participants must be greater than 0!');
    if (!applied) return void toast.error('Please set up and apply the schedule rule first.');
    if (plannedDates(occurrences).length === 0) return void toast.error('The schedule has no date left: bring back at least one date.');
    if (!data.isClubOwner) return void toast.error('Only the club owner can create or edit events.');
    if (!data.owner.ownerBody) return void toast.error(data.owner.missingMessage);
    const badAgenda = agendaItems.find((a) => !a.activity.trim());
    if (badAgenda) return void toast.error('Every agenda line needs an activity name.');

    try {
      const id = await saveInfo.mutateAsync({
        eventId: routeEventId,
        draft: {
          event: {
            title: basicInfo.title.trim(),
            description: basicInfo.description.trim() || null,
            location: basicInfo.location.trim(),
            expectedParticipants: participants,
            ...applied.schedule,
            startTime: `${applied.startTime}:00`,
            endTime: `${applied.endTime}:00`,
            occurrences,
          },
          agenda: agendaItems.map((a) => ({
            id: a.id.startsWith('new-') ? undefined : a.id,
            title: a.activity,
            startTime: a.timeStart,
            endTime: a.timeEnd,
            description: a.description,
          })),
          assignments: contributors
            .filter((c): c is Contributor & { userId: string } => Boolean(c.userId))
            .map((c) => ({ id: c.assignmentId, userId: c.userId, responsibility: c.responsibility })),
          vendorIds,
        },
        server: { agenda: data.agenda, assignments: data.assignments, eventVendors: data.eventVendors },
      });
      toast.success('Event information saved.');
      // A new event gets its edit URL (still on step 1); an edited one stays where it is.
      if (!isEdit) navigate(data.owner.editPath(id), { replace: true });
      else setHydrated(false); // reload the form from the saved data
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to save event.'));
    }
  };

  return (
    <div className="flex flex-col flex-1 min-h-0 overflow-hidden bg-[#F6FAFA]">
      {/* Page header */}
      <div className="flex-shrink-0 px-8 pt-5 pb-0 bg-white border-b border-[#EDF2F7] shadow-xs z-20">
        <p className="text-[11px] text-[#718096] tracking-wide">
          Planning &nbsp;/&nbsp; Events &nbsp;/&nbsp; <span className="font-semibold text-[#103633]">{isEdit ? 'Edit Event' : 'New Event'}</span>
        </p>
        <div className="flex items-center justify-between mt-1">
          <h1 className="text-[22px] font-bold tracking-tight text-[#181c1e]">
            {pageStep === 'SETUP'
              ? isEdit
                ? 'Edit Event & Schedule Setup'
                : 'Create New Event & Schedule Setup'
              : isEdit
                ? 'Edit Event & Budget Breakdown'
                : 'Create New Event & Budget Breakdown'}
          </h1>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={goToSetupPlan}
              className="px-4 py-2 text-[13px] font-medium text-[#718096] border border-[#E2E8F0] rounded-md hover:bg-[#F7FAFA] transition-colors cursor-pointer"
            >
              {pageStep === 'BREAKDOWN' ? `Back to ${data.owner.homeLabel}` : 'Cancel'}
            </button>
            {pageStep === 'BREAKDOWN' && !isLocked && (
              <button
                type="button"
                id="save-budget-btn"
                onClick={() => void budgetSave.current?.()}
                disabled={budgetSaving}
                className={cn(
                  'flex items-center gap-2 px-5 py-2 text-[13px] font-bold text-white bg-[#103633] rounded-md hover:bg-[#164844] shadow-xs transition-all cursor-pointer',
                  budgetSaving && 'opacity-60 cursor-not-allowed',
                )}
              >
                {budgetSaving ? (
                  <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Check size={14} />
                )}
                Save
              </button>
            )}
            {pageStep === 'SETUP' && (
              <button
                type="button"
                id="continue-to-breakdown-btn"
                onClick={handleContinueToBreakdown}
                disabled={saveInfo.isPending || !hydrated}
                className={cn(
                  'flex items-center gap-2 px-5 py-2 text-[13px] font-bold text-white bg-[#103633] rounded-md hover:bg-[#164844] shadow-xs transition-all cursor-pointer',
                  (saveInfo.isPending || !hydrated) && 'opacity-60 cursor-not-allowed',
                )}
              >
                {saveInfo.isPending && <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                {isLocked ? (
                  <>
                    View Budget Breakdown <ArrowRight size={14} />
                  </>
                ) : (
                  <>
                    <Check size={14} /> Save
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Step tabs */}
        <div className="flex items-center gap-8 mt-4 border-t border-[#EDF2F7] pt-2">
          {(
            [
              { key: 'SETUP', n: 1, label: 'Event Info & Schedule' },
              { key: 'BREAKDOWN', n: 2, label: 'Budget Items & Breakdown' },
            ] as const
          ).map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => {
                if (s.key === 'BREAKDOWN' && !routeEventId) {
                  toast.error('Save the event information first.');
                  return;
                }
                setPageStep(s.key);
              }}
              className={cn(
                'group flex items-center gap-2.5 pb-2.5 px-1 text-[13px] font-bold border-b-2 transition-all cursor-pointer',
                pageStep === s.key ? 'border-[#103633] text-[#103633]' : 'border-transparent text-[#718096] hover:text-[#181c1e] hover:border-[#CBD5E0]',
              )}
            >
              <span
                className={cn(
                  'w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-extrabold transition-colors',
                  pageStep === s.key ? 'bg-[#103633] text-white shadow-2xs' : 'bg-[#EDF2F7] text-[#718096] group-hover:bg-[#E2E8F0]',
                )}
              >
                {s.n}
              </span>
              <span>{s.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Both steps stay mounted; the inactive one is only hidden, so nothing typed is lost. */}
      <div className={cn(pageStep === 'SETUP' ? 'flex-1 overflow-y-auto px-6 py-6 bg-[#F6FAFA]' : 'hidden')}>
        {isLocked && hydrated && (
          <div className="mb-4 rounded-md border border-[#FBD38D] bg-[#FFFAF0] px-4 py-3 text-[13px] text-[#9C4221]">
            The plan is waiting for the Chairman (or closed), so this event cannot be changed now.
          </div>
        )}
        {!hydrated && (
          <div className="flex items-center gap-2 py-10 text-[13px] text-[#718096]">
            <span className="size-4 border-2 border-[#103633] border-t-transparent rounded-full animate-spin" />
            Loading event…
          </div>
        )}
        {hydrated && (
          <div className="flex flex-col gap-6">
            <BasicInformationSection data={basicInfo} onChange={(patch) => setBasicInfo((prev) => ({ ...prev, ...patch }))} />
            <RecurrenceSection
              applied={applied}
              occurrences={occurrences}
              range={range}
              readOnly={isLocked}
              onApply={applySchedule}
              onOccurrencesChange={setOccurrences}
              onReset={() => {
                setApplied(null);
                setOccurrences([]);
              }}
            />
            <AgendaSection items={agendaItems} onChange={setAgendaItems} />
            <ContributorsSection contributors={contributors} onChange={setContributors} clubMembers={data.members} />
            <VendorsSection
              vendorIds={vendorIds}
              onChange={setVendorIds}
              vendors={data.vendors}
              usedIds={new Set(data.items.map((i) => i.vendorId).filter((id): id is string => Boolean(id)))}
              readOnly={isLocked}
            />
          </div>
        )}
      </div>

      {pageStep === 'BREAKDOWN' && routeEventId && (
        <div className="flex flex-col flex-1 min-h-0">
          <BudgetBreakdownView
            eventId={routeEventId}
            eventName={data.event?.title || basicInfo.title || 'Event'}
            onBackToSetup={() => setPageStep('SETUP')}
            onConfirm={goToSetupPlan}
            expectedParticipants={data.event?.expectedParticipants}
            readOnly={isLocked}
            hideHeaderBreadcrumb
            saveRef={budgetSave}
            onSavingChange={setBudgetSaving}
          />
        </div>
      )}
    </div>
  );
}
