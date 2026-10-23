import { useState, useRef, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router';
import {
  Upload,
  X,
  MapPin,
  Users,
  ChevronDown,
  CalendarDays,
  Clock,
  Plus,
  Trash2,
  Pencil,
  GripVertical,
  UserPlus,
  Save,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Search,
  Check,
  RotateCcw,
  Repeat,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/useAuthStore';
import {
  useActiveBudgetPlan,
  useGetAgendaItems,
  useGetBudgetPlan,
  useGetClubMembers,
  useGetContributorAssignments,
  useGetEvent,
  useGetRecurrenceRules,
  useGetVersionDetail,
  usePreviewRecurrence,
  useSaveEventSetup,
  buildRuleInput,
  type ClubMember,
  type EventDto,
} from '@/features/budget-planning';
import { getApiErrorMessage } from '@/utils/api-error';
import { useTargetedFiscalYear } from '@/features/fiscal-year';
import { BudgetBreakdownView, type Occurrence } from './BudgetBreakdownView';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface AgendaItem {
  id: string;
  timeStart: string;
  timeEnd: string;
  activity: string;
  description: string;
}

export interface Contributor {
  id: string;
  userId?: string;
  initials: string;
  name: string;
  role: string;
  responsibility: string;
  color: string;
}

export interface BasicInfo {
  imageUrl: string | null;
  title: string;
  description: string;
  location: string;
  participants: string;
}

export interface RecurrenceConfig {
  frequency: FreqType;
  interval: number;
  byWeekday: Set<number>;
  byMonthDay: string;
  seriesStart: string;
  seriesEnd: string;
  sessionStartTime: string | null;
  sessionEndTime: string | null;
  durationMinutes: number | null;
  isRuleActive: boolean;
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
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (ev) => onChange({ imageUrl: ev.target?.result as string });
      reader.readAsDataURL(file);
    }
  };

  return (
    <Section number={1} title="Basic Information">
      {/* Avatar & Banner */}
      <div className="mb-5">
        <div className="flex items-center justify-between mb-2">
          <Label>Event Avatar &amp; Banner Image</Label>
        </div>
        <div className="flex items-center gap-4">
          <div className="relative w-[72px] h-[72px] rounded-md border-2 border-dashed border-[#E2E8F0] bg-[#F7FAFA] flex items-center justify-center overflow-hidden flex-shrink-0">
            {data.imageUrl ? (
              <img src={data.imageUrl} alt="Event avatar" className="w-full h-full object-cover" />
            ) : (
              <div className="flex flex-col items-center gap-1">
                <Users size={22} className="text-[#CBD5E0]" />
                <span className="text-[9px] text-[#A0AEC0]">1:1</span>
              </div>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium text-[#103633] border border-[#103633] rounded-md hover:bg-[#EEF5F4] transition-colors cursor-pointer"
            >
              <Upload size={12} />
              Upload Image
            </button>
            {data.imageUrl && (
              <button
                type="button"
                onClick={() => onChange({ imageUrl: null })}
                className="flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium text-[#718096] border border-[#E2E8F0] rounded-md hover:bg-[#F7FAFA] transition-colors cursor-pointer"
              >
                <X size={12} />
                Remove
              </button>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={handleFileChange}
          />
        </div>
      </div>

      {/* Title */}
      <div className="mb-4">
        <Label required>Event Title (VARCHAR 255)</Label>
        <Input
          id="event-title"
          placeholder="e.g. Neon Nights Badminton Residency (FY2026)"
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

// ─── Section 2: Recurrence Rule & Frequency (Interactive Google Calendar View) ──

const SLOT_MINUTES = 30;
const SLOT_H = 24; // 24px per half-hour slot => 48px per hour

function slotToTimeStr(slot: number): string {
  const totalMin = (slot * SLOT_MINUTES) % (24 * 60);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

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

type FreqType = 'ONCE' | 'WEEKLY' | 'MONTHLY';
const FREQ_LABELS: Record<FreqType, string> = {
  ONCE: 'Once',
  WEEKLY: 'Weekly',
  MONTHLY: 'Monthly',
};

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

// Mini Calendar 6x7 Matrix Generator
function getMiniCalendarDays(year: number, month: number) {
  const firstDay = new Date(year, month, 1).getDay(); // 0 is Sunday
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysInPrevMonth = new Date(year, month, 0).getDate();

  const days: { day: number; isCurrentMonth: boolean; dateObj: Date }[] = [];

  for (let i = firstDay - 1; i >= 0; i--) {
    const day = daysInPrevMonth - i;
    days.push({ day, isCurrentMonth: false, dateObj: new Date(year, month - 1, day) });
  }

  for (let day = 1; day <= daysInMonth; day++) {
    days.push({ day, isCurrentMonth: true, dateObj: new Date(year, month, day) });
  }

  const remaining = 42 - days.length;
  for (let day = 1; day <= remaining; day++) {
    days.push({ day, isCurrentMonth: false, dateObj: new Date(year, month + 1, day) });
  }

  return days;
}

// Get 7 Days of the Week for a Base Date (Sunday to Saturday)
function getWeekDays(baseDate: Date) {
  const start = new Date(baseDate);
  const day = start.getDay(); // 0 is Sunday
  start.setDate(start.getDate() - day);
  start.setHours(0, 0, 0, 0);

  const labels = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return {
      dateObj: d,
      label: labels[i],
      date: d.getDate(),
      month: d.getMonth(),
      year: d.getFullYear(),
      full: d.toLocaleDateString('en-US', { weekday: 'long' }),
      weekdayIdx: i === 0 ? 6 : i - 1, // 0=Mon, ..., 6=Sun
      isToday: d.toDateString() === new Date().toDateString(),
    };
  });
}

function formatHeaderTitle(currentDate: Date, viewMode: 'week' | 'day'): string {
  if (viewMode === 'day') {
    return currentDate.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
  }

  const days = getWeekDays(currentDate);
  const start = days[0].dateObj;
  const end = days[6].dateObj;

  if (start.getMonth() === end.getMonth()) {
    const month = start.toLocaleDateString('en-US', { month: 'long' });
    return `${month} ${start.getDate()} – ${end.getDate()}, ${start.getFullYear()}`;
  } else if (start.getFullYear() === end.getFullYear()) {
    const startM = start.toLocaleDateString('en-US', { month: 'short' });
    const endM = end.toLocaleDateString('en-US', { month: 'short' });
    return `${startM} ${start.getDate()} – ${endM} ${end.getDate()}, ${start.getFullYear()}`;
  } else {
    const startM = start.toLocaleDateString('en-US', { month: 'short' });
    const endM = end.toLocaleDateString('en-US', { month: 'short' });
    return `${startM} ${start.getDate()}, ${start.getFullYear()} – ${endM} ${end.getDate()}, ${end.getFullYear()}`;
  }
}

function formatDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseDateStr(str: string): Date {
  const parts = str.split('-').map(Number);
  return new Date(parts[0], (parts[1] || 1) - 1, parts[2] || 1);
}

function getWeekdayIdx(d: Date): number {
  return d.getDay() === 0 ? 6 : d.getDay() - 1; // 0=Mon, ..., 6=Sun
}

function getWeekDiff(d1: Date, d2: Date): number {
  const monday1 = new Date(d1.getFullYear(), d1.getMonth(), d1.getDate());
  monday1.setDate(monday1.getDate() - (monday1.getDay() === 0 ? 6 : monday1.getDay() - 1));

  const monday2 = new Date(d2.getFullYear(), d2.getMonth(), d2.getDate());
  monday2.setDate(monday2.getDate() - (monday2.getDay() === 0 ? 6 : monday2.getDay() - 1));

  const diffMs = monday2.getTime() - monday1.getTime();
  return Math.round(diffMs / (7 * 24 * 60 * 60 * 1000));
}

function computeOccurrences(
  startStr: string,
  endStr: string,
  freq: FreqType,
  intervalVal: number,
  weekdaySet: Set<number>,
  monthDayStr: string,
  baseDate: Date | null,
): Occurrence[] {
  if (!startStr || !endStr) return [];
  const start = parseDateStr(startStr);
  const end = parseDateStr(endStr);
  if (start > end) return [];

  const list: Occurrence[] = [];
  const cur = new Date(start);

  if (freq === 'ONCE') {
    list.push({
      id: `occ-${formatDateStr(cur)}`,
      date: cur.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }),
    });
    return list;
  }

  let count = 0;
  while (cur <= end && count < 200) {
    const curStr = formatDateStr(cur);
    const calWeekday = getWeekdayIdx(cur);

    let matches = false;
    if (freq === 'WEEKLY') {
      if (weekdaySet.has(calWeekday)) {
        if (intervalVal <= 1) {
          matches = true;
        } else {
          const diffWeeks = getWeekDiff(start, cur);
          if (diffWeeks >= 0 && diffWeeks % intervalVal === 0) {
            matches = true;
          }
        }
      }
    } else if (freq === 'MONTHLY') {
      const targetDay = monthDayStr ? Number(monthDayStr) : (baseDate ? baseDate.getDate() : 1);
      if (cur.getDate() === targetDay) {
        if (intervalVal <= 1) {
          matches = true;
        } else {
          const diffMonths = (cur.getFullYear() - start.getFullYear()) * 12 + (cur.getMonth() - start.getMonth());
          if (diffMonths >= 0 && diffMonths % intervalVal === 0) {
            matches = true;
          }
        }
      }
    }

    if (matches) {
      list.push({
        id: `occ-${curStr}`,
        date: cur.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }),
      });
    }

    cur.setDate(cur.getDate() + 1);
    count++;
  }

  return list;
}

/** A rule already saved on the server, to show and edit instead of starting empty. */
export interface InitialRule {
  frequency: FreqType;
  interval: number;
  /** 0 = Monday … 6 = Sunday */
  byWeekday: number[];
  byMonthDay: string;
  seriesStart: string;
  seriesEnd: string;
  /** HH:mm[:ss] */
  startTime: string;
  durationMinutes: number;
}

function minutesOfDay(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function RecurrenceSection({
  onOccurrencesChange,
  onConfigChange,
  previewRule,
  initialRule,
}: {
  initialRule?: InitialRule;
  onOccurrencesChange?: (occs: Occurrence[] | undefined) => void;
  onConfigChange?: (config: RecurrenceConfig) => void;
  /** Asks the server to generate the sessions; rejects when the schedule is invalid (e.g. outside the fiscal year). */
  previewRule?: (config: RecurrenceConfig) => Promise<{ sessionCount: number; totalHours: number }>;
} = {}) {
  // ── Navigation & View Mode state ──
  const initialStart = initialRule ? parseDateStr(initialRule.seriesStart) : null;
  const initialLo = initialRule ? Math.floor(minutesOfDay(initialRule.startTime) / SLOT_MINUTES) : null;
  const initialHi =
    initialRule && initialLo !== null
      ? initialLo + Math.max(1, Math.round(initialRule.durationMinutes / SLOT_MINUTES)) - 1
      : null;

  const [currentDate, setCurrentDate] = useState<Date>(() => initialStart ?? new Date()); // the rule's first day, else today
  const [viewMode, setViewMode] = useState<'week' | 'day'>('week');
  const [miniDate, setMiniDate] = useState<Date>(() => {
    const d = initialStart ?? new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  // ── Drag & Selection state ──
  const [dragDayIdx, setDragDayIdx] = useState<number | null>(null);
  const [dragDateObj, setDragDateObj] = useState<Date | null>(initialStart);
  const [selLo, setSelLo] = useState<number | null>(initialLo);
  const [selHi, setSelHi] = useState<number | null>(initialHi);
  const [anchor, setAnchor] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [hoverDayIdx, setHoverDayIdx] = useState<number | null>(null);
  const [hoverSlot, setHoverSlot] = useState<number | null>(null);

  // ── Modals & Activation state ──
  const [showRecurrenceModal, setShowRecurrenceModal] = useState(false);
  const [isRuleActive, setIsRuleActive] = useState(Boolean(initialRule));

  // ── Recurrence config state ──
  const [frequency, setFrequency] = useState<FreqType>(initialRule?.frequency ?? 'WEEKLY');
  const [interval, setIntervalVal] = useState(initialRule?.interval ?? 1);
  const [byWeekday, setByWeekday] = useState<Set<number>>(() => new Set(initialRule?.byWeekday ?? []));
  const [byMonthDay, setByMonthDay] = useState(initialRule?.byMonthDay ?? '');
  const [seriesStart, setSeriesStart] = useState(() => initialRule?.seriesStart ?? formatDateStr(new Date()));
  const [seriesEnd, setSeriesEnd] = useState(initialRule?.seriesEnd ?? '');

  const gridRef = useRef<HTMLDivElement>(null);

  // Auto scroll to 8 AM on mount
  useEffect(() => {
    if (gridRef.current) {
      // Show the saved session (a little above it), else start at 8:00 AM
      gridRef.current.scrollTop = initialLo !== null ? Math.max(0, initialLo - 2) * SLOT_H : 8 * 48;
    }
  }, []);

  // Compute active columns based on viewMode
  const weekDays = getWeekDays(currentDate);
  const displayDays = viewMode === 'week'
    ? weekDays
    : [{
      dateObj: currentDate,
      label: ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][currentDate.getDay()],
      date: currentDate.getDate(),
      month: currentDate.getMonth(),
      year: currentDate.getFullYear(),
      full: currentDate.toLocaleDateString('en-US', { weekday: 'long' }),
      weekdayIdx: currentDate.getDay() === 0 ? 6 : currentDate.getDay() - 1,
      isToday: currentDate.toDateString() === new Date().toDateString(),
    }];

  // ── Navigation Handlers ──
  // The big calendar and the mini month calendar always show the same moment.
  const goTo = (date: Date) => {
    setCurrentDate(date);
    setMiniDate(new Date(date.getFullYear(), date.getMonth(), 1));
  };

  const shiftBy = (days: number) => {
    const next = new Date(currentDate);
    next.setDate(next.getDate() + days);
    goTo(next);
  };

  const handlePrev = () => shiftBy(viewMode === 'week' ? -7 : -1);
  const handleNext = () => shiftBy(viewMode === 'week' ? 7 : 1);
  const handleToday = () => goTo(new Date());

  // Mini calendar arrows move one month; the big calendar jumps to the same day of that month
  // (clamped to the month's last day), so it shows the matching week / day.
  const shiftMonths = (months: number) => {
    const target = new Date(currentDate.getFullYear(), currentDate.getMonth() + months, 1);
    const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
    target.setDate(Math.min(currentDate.getDate(), lastDay));
    goTo(target);
  };
  const handleMiniPrev = () => shiftMonths(-1);
  const handleMiniNext = () => shiftMonths(1);

  const handleSelectMiniDay = (d: Date) => {
    goTo(new Date(d));
  };

  // ── Derived selection values ──
  const sessionStartTime = selLo !== null ? slotToTimeStr(selLo) : null;
  const durationMinutes = selLo !== null && selHi !== null
    ? (selHi - selLo + 1) * SLOT_MINUTES
    : null;
  const sessionEndSlot = selHi !== null ? selHi + 1 : null;
  const sessionEndTime = sessionEndSlot !== null ? slotToTimeStr(sessionEndSlot % 48) : null;
  const crossesMidnight = sessionEndSlot !== null && sessionEndSlot >= 48;

  // Opened on a saved rule: tell the page about it (it is already "applied"), once.
  useEffect(() => {
    if (!initialRule) return;
    onConfigChange?.({
      frequency,
      interval,
      byWeekday,
      byMonthDay,
      seriesStart,
      seriesEnd,
      sessionStartTime,
      sessionEndTime,
      durationMinutes,
      isRuleActive: true,
    });
    const occs = computeOccurrences(seriesStart, seriesEnd, frequency, interval, byWeekday, byMonthDay, dragDateObj);
    onOccurrencesChange?.(occs.length > 0 ? occs : undefined);
  }, []);

  // ── Drag calculation helpers ──
  const getSlotFromY = (clientY: number): number => {
    const el = gridRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const relY = clientY - rect.top + el.scrollTop;
    return Math.max(0, Math.min(47, Math.floor(relY / SLOT_H)));
  };

  const handleDayMouseDown = (dayIdx: number, dayObj: Date, e: React.MouseEvent) => {
    e.preventDefault();
    const slot = getSlotFromY(e.clientY);
    setDragDayIdx(dayIdx);
    setDragDateObj(dayObj);
    setSeriesStart(formatDateStr(dayObj));
    setAnchor(slot);
    setSelLo(slot);
    setSelHi(slot);
    setIsDragging(true);
  };

  const handleDayMouseMove = (dayIdx: number, e: React.MouseEvent) => {
    const slot = getSlotFromY(e.clientY);
    setHoverDayIdx(dayIdx);
    setHoverSlot(slot);
    if (!isDragging || anchor === null || dragDayIdx !== dayIdx) return;
    setSelLo(Math.min(anchor, slot));
    setSelHi(Math.max(anchor, slot));
  };

  const handleMouseUp = () => {
    if (isDragging) {
      setIsDragging(false);
      if (selLo !== null && selHi !== null && dragDayIdx !== null && dragDateObj !== null) {
        const weekday = getWeekdayIdx(dragDateObj);
        const start = formatDateStr(dragDateObj);
        setByWeekday(new Set([weekday]));
        setSeriesStart(start);
        // End date starts equal to the start date (a single day); the user extends it for a series.
        setSeriesEnd((prev) => (!prev || prev < start ? start : prev));
        setShowRecurrenceModal(true);
      }
    }
  };

  // Global mouseup listener for smooth drag end
  useEffect(() => {
    const onWindowMouseUp = () => {
      if (isDragging) {
        setIsDragging(false);
        if (selLo !== null && selHi !== null && dragDayIdx !== null && dragDateObj !== null) {
          const weekday = getWeekdayIdx(dragDateObj);
          setByWeekday(new Set([weekday]));
          setSeriesStart(formatDateStr(dragDateObj));
          setShowRecurrenceModal(true);
        }
      }
    };
    window.addEventListener('mouseup', onWindowMouseUp);
    return () => window.removeEventListener('mouseup', onWindowMouseUp);
  }, [isDragging, selLo, selHi, dragDayIdx, dragDateObj]);

  const toggleWeekday = (idx: number) => {
    setByWeekday((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) {
        if (next.size > 1) next.delete(idx);
      } else {
        next.add(idx);
      }
      return next;
    });
  };

  const intervalLabel = frequency === 'WEEKLY' ? 'week' : 'month';

  // ── Recurrence summary text ──
  const summaryParts: string[] = [];
  if (sessionStartTime && sessionEndTime && durationMinutes) {
    summaryParts.push(`${sessionStartTime} – ${sessionEndTime}${crossesMidnight ? ' (+1)' : ''} (${formatDuration(durationMinutes)})`);
  }
  if (frequency !== 'ONCE') {
    const freqStr = interval === 1 ? FREQ_LABELS[frequency] : `Every ${interval} ${intervalLabel}s`;
    summaryParts.push(freqStr);
    if (frequency === 'WEEKLY' && byWeekday.size > 0) {
      summaryParts.push(`on ${Array.from(byWeekday).sort().map((i) => WEEKDAYS[i]).join(', ')}`);
    }
  }
  if (seriesStart) summaryParts.push(`from ${seriesStart}`);
  if (seriesEnd) summaryParts.push(`to ${seriesEnd}`);

  const handleClearSelection = () => {
    setDragDayIdx(null);
    setDragDateObj(null);
    setSelLo(null);
    setSelHi(null);
    setAnchor(null);
    setIsRuleActive(false);
    setShowRecurrenceModal(false);
    onOccurrencesChange?.(undefined);
    onConfigChange?.({
      frequency,
      interval,
      byWeekday,
      byMonthDay,
      seriesStart,
      seriesEnd,
      sessionStartTime: null,
      sessionEndTime: null,
      durationMinutes: null,
      isRuleActive: false,
    });
  };

  const handleApplyRule = async () => {
    let finalStart = seriesStart;
    if (dragDateObj) {
      const dragStr = formatDateStr(dragDateObj);
      const dragWeekday = getWeekdayIdx(dragDateObj);
      if (byWeekday.has(dragWeekday) && (!finalStart || finalStart > dragStr)) {
        finalStart = dragStr;
        setSeriesStart(dragStr);
      }
    }
    if (!finalStart) {
      toast.error('Please select a Start Date for the recurrence series.');
      return;
    }
    if (!seriesEnd) {
      toast.error('Please select an End Date for the recurrence series.');
      return;
    }

    const config: RecurrenceConfig = {
      frequency,
      interval,
      byWeekday,
      byMonthDay,
      seriesStart: finalStart,
      seriesEnd,
      sessionStartTime: sessionStartTime || '08:00',
      sessionEndTime: sessionEndTime || '10:00',
      durationMinutes: durationMinutes || 120,
      isRuleActive: true,
    };

    // The server generates the sessions and rejects schedules that fall outside the fiscal year.
    let serverSessionCount: number | null = null;
    if (previewRule) {
      try {
        serverSessionCount = (await previewRule(config)).sessionCount;
      } catch (err) {
        toast.error(getApiErrorMessage(err, 'The schedule is not valid.'));
        return;
      }
    }

    setIsRuleActive(true);
    setShowRecurrenceModal(false);

    const generated = computeOccurrences(
      finalStart,
      seriesEnd,
      frequency,
      interval,
      byWeekday,
      byMonthDay,
      dragDateObj,
    );
    onOccurrencesChange?.(generated.length > 0 ? generated : undefined);
    onConfigChange?.(config);
    toast.success(`Recurrence rule saved and applied (${serverSessionCount ?? generated.length} sessions)!`);
  };

  // ── Evaluate whether a calendar date should show an active event instance ──
  const isDateMatchingRule = (calDate: Date, calDateStr: string): boolean => {
    if (!isRuleActive || selLo === null || selHi === null) return false;

    let effStart = seriesStart;
    if (dragDateObj) {
      const dragStr = formatDateStr(dragDateObj);
      const dragWeekday = getWeekdayIdx(dragDateObj);
      if (byWeekday.has(dragWeekday) && (!effStart || effStart > dragStr)) {
        effStart = dragStr;
      }
    }

    if (effStart && calDateStr < effStart) return false;
    if (seriesEnd && calDateStr > seriesEnd) return false;

    if (frequency === 'ONCE') {
      const targetStr = dragDateObj ? formatDateStr(dragDateObj) : effStart;
      return calDateStr === targetStr;
    }

    if (frequency === 'WEEKLY') {
      const calWeekday = getWeekdayIdx(calDate);
      if (!byWeekday.has(calWeekday)) return false;

      if (interval > 1) {
        const baseObj = effStart ? parseDateStr(effStart) : (dragDateObj || calDate);
        const diffWeeks = getWeekDiff(baseObj, calDate);
        if (diffWeeks < 0 || diffWeeks % interval !== 0) return false;
      }
      return true;
    }

    if (frequency === 'MONTHLY') {
      const targetDay = byMonthDay ? Number(byMonthDay) : (dragDateObj ? dragDateObj.getDate() : 1);
      if (calDate.getDate() !== targetDay) return false;

      if (interval > 1) {
        const baseObj = effStart ? parseDateStr(effStart) : (dragDateObj || calDate);
        const diffMonths = (calDate.getFullYear() - baseObj.getFullYear()) * 12 + (calDate.getMonth() - baseObj.getMonth());
        if (diffMonths < 0 || diffMonths % interval !== 0) return false;
      }
      return true;
    }

    return false;
  };

  const miniCalendarDays = getMiniCalendarDays(miniDate.getFullYear(), miniDate.getMonth());

  return (
    <Section
      number={2}
      title="Event Schedule & Recurrence Rule"
      action={
        <div className="flex items-center gap-2">
          {selLo !== null && (
            <button
              type="button"
              onClick={() => setShowRecurrenceModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-semibold text-[#103633] border border-[#103633] rounded-md hover:bg-[#EEF5F4] transition-colors"
            >
              <Clock size={13} />
              {isRuleActive ? 'Edit Recurrence Rule' : 'Setup Recurrence'}
            </button>
          )}
          {selLo !== null && (
            <button
              type="button"
              onClick={handleClearSelection}
              className="flex items-center gap-1 px-2.5 py-1.5 text-[12px] text-[#718096] hover:text-red-500 rounded-md transition-colors"
            >
              <RotateCcw size={12} />
              Reset
            </button>
          )}
        </div>
      }
    >
      {/* ── Google Calendar Outer Container ── */}
      <div className="rounded-xl border border-[#dadce0] bg-white overflow-hidden shadow-xs">

        {/* ── Top Bar: Date title, navigation arrows, today button, and View Mode switcher ── */}
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#dadce0] bg-[#FAFBFC]">
          <div className="flex items-center gap-3">
            <span className="text-[14px] font-bold text-[#3c4043] tracking-tight">
              {formatHeaderTitle(currentDate, viewMode)}
            </span>
            <div className="flex items-center border border-[#dadce0] rounded-md bg-white overflow-hidden shadow-2xs">
              <button
                type="button"
                onClick={handlePrev}
                title={viewMode === 'week' ? 'Previous week' : 'Previous day'}
                className="p-1 hover:bg-[#F1F3F4] text-[#5f6368] transition-colors"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                onClick={handleToday}
                className="px-2.5 py-0.5 text-[11px] font-semibold text-[#3c4043] border-x border-[#dadce0] hover:bg-[#F1F3F4] transition-colors"
              >
                Today
              </button>
              <button
                type="button"
                onClick={handleNext}
                title={viewMode === 'week' ? 'Next week' : 'Next day'}
                className="p-1 hover:bg-[#F1F3F4] text-[#5f6368] transition-colors"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* View Mode Toggle: Week vs Day */}
            <div className="flex items-center border border-[#dadce0] rounded-md overflow-hidden bg-white shadow-2xs">
              <button
                type="button"
                onClick={() => setViewMode('week')}
                className={cn(
                  'px-3 py-1 text-[11px] font-semibold transition-all',
                  viewMode === 'week'
                    ? 'bg-[#103633] text-white shadow-xs'
                    : 'text-[#5f6368] hover:bg-[#F1F3F4]',
                )}
              >
                Week
              </button>
              <button
                type="button"
                onClick={() => setViewMode('day')}
                className={cn(
                  'px-3 py-1 text-[11px] font-semibold border-l border-[#dadce0] transition-all',
                  viewMode === 'day'
                    ? 'bg-[#103633] text-white shadow-xs'
                    : 'text-[#5f6368] hover:bg-[#F1F3F4]',
                )}
              >
                Day
              </button>
            </div>


          </div>
        </div>

        {/* ── Active Recurrence Rule Banner ── */}
        {isRuleActive && (
          <div className="flex items-center justify-between px-4 py-2 bg-[#EEF5F4] border-b border-[#D0E2DF] text-[#103633] text-[12px]">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#103633] text-white text-[10px]">
                <Check size={12} strokeWidth={3} />
              </span>
              <span className="font-bold">Active recurrence rule:</span>
              <span className="text-[#181c1e] font-medium">{summaryParts.join(' · ')}</span>
            </div>
            <button
              type="button"
              onClick={() => setShowRecurrenceModal(true)}
              className="text-[11px] font-bold text-[#103633] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <Clock size={12} />
              Edit rule
            </button>
          </div>
        )}

        {/* ── Main Area: Left Mini Calendar Sidebar + Right Full Grid ── */}
        <div className="flex min-h-[560px]">

          {/* ──── LEFT SIDEBAR (Clean Mini Calendar & Navigation) ──── */}
          <div className="w-[230px] flex-shrink-0 border-r border-[#dadce0] bg-white p-3.5 flex flex-col gap-4 select-none">

            {/* Mini Calendar Month Widget */}
            <div>
              <div className="flex items-center justify-between mb-2 px-1">
                <span className="text-[13px] font-bold text-[#3c4043]">
                  {miniDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                </span>
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    onClick={handleMiniPrev}
                    className="p-1 text-[#5f6368] hover:bg-[#F1F3F4] rounded-full transition-colors"
                  >
                    <ChevronLeft size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={handleMiniNext}
                    className="p-1 text-[#5f6368] hover:bg-[#F1F3F4] rounded-full transition-colors"
                  >
                    <ChevronRight size={14} />
                  </button>
                </div>
              </div>

              {/* Day headers S M T W T F S */}
              <div className="grid grid-cols-7 text-center mb-1">
                {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
                  <span key={i} className="text-[10px] font-medium text-[#70757a] py-1">
                    {d}
                  </span>
                ))}
              </div>

              {/* Dynamic Matrix of days */}
              <div className="grid grid-cols-7 text-center gap-y-1">
                {miniCalendarDays.map((item, idx) => {
                  const isSelectedDay =
                    item.dateObj.toDateString() === currentDate.toDateString();
                  const isTodayHighlight =
                    item.dateObj.toDateString() === new Date().toDateString();
                  // A session of the applied rule falls on this day
                  const hasOccurrence = isDateMatchingRule(item.dateObj, formatDateStr(item.dateObj));

                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleSelectMiniDay(item.dateObj)}
                      className={cn(
                        'relative w-6 h-6 mx-auto rounded-full text-[11px] flex items-center justify-center transition-all',
                        isSelectedDay
                          ? 'bg-[#103633] text-white font-bold shadow-xs scale-105'
                          : isTodayHighlight
                            ? 'bg-[#1A73E8] text-white font-semibold'
                            : item.isCurrentMonth
                              ? 'text-[#3c4043] hover:bg-[#F1F3F4] hover:text-[#103633]'
                              : 'text-[#9aa0a6] hover:bg-[#F1F3F4]',
                      )}
                    >
                      {item.day}
                      {hasOccurrence && (
                        <span
                          className={cn(
                            'absolute -bottom-0.5 left-1/2 -translate-x-1/2 size-1 rounded-full',
                            isSelectedDay || isTodayHighlight ? 'bg-white' : 'bg-[#103633]',
                          )}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Search for people */}
            <div>
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#70757a]" />
                <input
                  type="text"
                  placeholder="Search for people"
                  className="w-full pl-8 pr-3 py-1.5 text-[12px] bg-[#F1F3F4] border-none rounded-md text-[#3c4043] placeholder:text-[#70757a] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#103633]"
                />
              </div>
            </div>


          </div>

          {/* ──── RIGHT MAIN: Dynamic Full-Width Grid (Week or Day View) ──── */}
          <div
            key={`${viewMode}-${currentDate.toISOString()}`}
            className="flex-1 flex flex-col min-w-0 overflow-hidden bg-white select-none animate-in fade-in duration-200"
          >

            {/* ── Fixed Header: Day titles SUN 16, MON 17, etc. ── */}
            <div className="flex border-b border-[#dadce0] bg-white flex-shrink-0">
              {/* GMT Corner */}
              <div className="w-16 flex-shrink-0 flex items-center justify-center border-r border-[#dadce0] text-[10px] text-[#70757a] font-mono">
                GMT+07
              </div>

              {/* Day Column Headers */}
              <div
                className={cn(
                  'flex-1 grid divide-x divide-[#dadce0]',
                  viewMode === 'week' ? 'grid-cols-7' : 'grid-cols-1',
                )}
              >
                {displayDays.map((d) => (
                  <div key={d.label + d.date} className="py-2 px-3 text-center transition-colors">
                    <div className="text-[11px] font-medium text-[#70757a] tracking-wider uppercase">
                      {d.label}
                    </div>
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

            {/* ── All-Day Row (Working day for Indepen on SAT 22 Aug 2026) ── */}
            <div className="flex border-b border-[#dadce0] bg-[#FAFBFC] flex-shrink-0 min-h-[30px] items-center">
              <div className="w-16 flex-shrink-0 border-r border-[#dadce0] text-[9px] uppercase tracking-wider text-[#70757a] text-center">
                All-day
              </div>
              <div
                className={cn(
                  'flex-1 grid divide-x divide-[#dadce0] h-full items-center',
                  viewMode === 'week' ? 'grid-cols-7' : 'grid-cols-1',
                )}
              >
                {displayDays.map((d) => (
                  <div key={d.label + d.date} className="px-1.5 py-0.5 min-h-[26px] flex items-center" />
                ))}
              </div>
            </div>

            {/* ── Scrollable 24h Timeline Grid ── */}
            <div
              ref={gridRef}
              className="flex-1 overflow-y-auto relative h-[480px] bg-white"
              style={{ cursor: isDragging ? 'ns-resize' : 'crosshair' }}
              onMouseUp={handleMouseUp}
            >
              <div className="flex min-h-[1152px]">

                {/* Left Hour Gutter (0 AM to 11 PM) */}
                <div className="w-16 flex-shrink-0 border-r border-[#dadce0] bg-white select-none">
                  {Array.from({ length: 24 }, (_, h) => (
                    <div
                      key={h}
                      style={{ height: SLOT_H * 2 }}
                      className="border-b border-[#F1F3F4] pr-2 text-right text-[10px] text-[#70757a] font-mono flex items-start justify-end pt-0.5"
                    >
                      {h === 0 ? '' : getHourLabel(h)}
                    </div>
                  ))}
                </div>

                {/* Grid Columns */}
                <div
                  className={cn(
                    'flex-1 grid divide-x divide-[#dadce0] relative',
                    viewMode === 'week' ? 'grid-cols-7' : 'grid-cols-1',
                  )}
                >
                  {displayDays.map((calDay, dayIdx) => {
                    const calDateStr = formatDateStr(calDay.dateObj);
                    const isDraftSelected =
                      !isRuleActive &&
                      dragDateObj !== null &&
                      dragDateObj.toDateString() === calDay.dateObj.toDateString() &&
                      selLo !== null &&
                      selHi !== null;

                    const isConfirmedEvent = isDateMatchingRule(calDay.dateObj, calDateStr);

                    return (
                      <div
                        key={calDay.label + calDay.date}
                        className="relative flex flex-col"
                        onMouseDown={(e) => handleDayMouseDown(dayIdx, calDay.dateObj, e)}
                        onMouseMove={(e) => handleDayMouseMove(dayIdx, e)}
                      >
                        {/* 48 half-hour slots per day */}
                        {Array.from({ length: 48 }, (_, slotIdx) => {
                          const isHovered =
                            !isDragging && hoverDayIdx === dayIdx && hoverSlot === slotIdx;
                          return (
                            <div
                              key={slotIdx}
                              style={{ height: SLOT_H }}
                              className={cn(
                                'border-b transition-colors',
                                slotIdx % 2 === 1 ? 'border-[#E2E8F0]' : 'border-[#F1F3F4]',
                                isHovered && 'bg-[#EEF5F4]/60',
                              )}
                            />
                          );
                        })}

                        {/* Current User Selection Block while dragging (draft) */}
                        {isDraftSelected && (
                          <div
                            style={{
                              top: selLo! * SLOT_H,
                              height: (selHi! - selLo! + 1) * SLOT_H,
                            }}
                            className="absolute left-1 right-1 rounded-md bg-[#103633]/20 border-2 border-[#103633] text-[#103633] px-2 py-1 shadow-sm z-20 flex flex-col justify-start overflow-hidden pointer-events-none"
                          >
                            <div className="text-[11px] font-bold truncate leading-tight">
                              {sessionStartTime} – {sessionEndTime}
                            </div>
                            {durationMinutes && (
                              <div className="text-[10px] font-medium opacity-80 truncate">
                                ({formatDuration(durationMinutes)})
                              </div>
                            )}
                          </div>
                        )}

                        {/* Confirmed Applied Event Block */}
                        {isConfirmedEvent && (
                          <div
                            style={{
                              top: selLo! * SLOT_H,
                              height: (selHi! - selLo! + 1) * SLOT_H,
                            }}
                            onClick={(e) => {
                              e.stopPropagation();
                              setShowRecurrenceModal(true);
                            }}
                            title="Click to view / edit recurrence rule"
                            className="absolute left-1 right-1 rounded-md bg-[#103633] text-white px-2.5 py-1.5 shadow-md z-20 flex flex-col justify-start overflow-hidden cursor-pointer hover:bg-[#164844] transition-all hover:scale-[1.01]"
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[11px] font-bold truncate leading-tight text-white">
                                {sessionStartTime} – {sessionEndTime}
                              </span>
                              {frequency !== 'ONCE' && (
                                <RotateCcw size={10} className="text-white/80 flex-shrink-0" />
                              )}
                            </div>
                            {durationMinutes && (
                              <div className="text-[10px] text-white/80 font-medium truncate mt-0.5">
                                {formatDuration(durationMinutes)} {frequency !== 'ONCE' ? '· Recurring series' : '· Event session'}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>

      {/* ── Recurrence Setup Modal Dialog (Opens when drag / sweeping completes) ── */}
      {showRecurrenceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="w-full max-w-lg bg-white rounded-xl shadow-2xl border border-[#EDF2F7] overflow-hidden flex flex-col animate-in zoom-in-95 duration-150">

            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-[#EDF2F7] flex items-center justify-between bg-[#FAFCFC]">
              <div>
                <h3 className="text-[16px] font-bold text-[#181c1e]">
                  Setup Recurrence Rule &amp; Dates
                </h3>
                {dragDateObj !== null && sessionStartTime && sessionEndTime && (
                  <p className="text-[12px] text-[#103633] font-semibold mt-0.5">
                    {dragDateObj.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })} · {sessionStartTime} – {sessionEndTime} ({formatDuration(durationMinutes || 0)})
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setShowRecurrenceModal(false)}
                className="p-1 rounded-md text-[#718096] hover:text-[#181c1e] hover:bg-[#EDF2F7] transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body: Recurrence Rule Controls */}
            <div className="px-6 py-5 flex flex-col gap-4 max-h-[75vh] overflow-y-auto">

              {/* Series Date Range */}
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#718096] mb-2">
                  Series Date Range
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label required>Start Date</Label>
                    <div className="relative">
                      <CalendarDays size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#718096]" />
                      <input
                        id="series-start-date"
                        type="date"
                        value={seriesStart}
                        onChange={(e) => setSeriesStart(e.target.value)}
                        className="w-full rounded-md border border-[#E2E8F0] bg-white pl-8 pr-3 py-2 text-[13px] text-[#181c1e] focus:outline-none focus:ring-2 focus:ring-[#103633]/30 focus:border-[#103633] transition-all"
                      />
                    </div>
                  </div>
                  <div>
                    <Label required>End Date</Label>
                    <div className="relative">
                      <CalendarDays size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#718096]" />
                      <input
                        id="series-end-date"
                        type="date"
                        value={seriesEnd}
                        onChange={(e) => setSeriesEnd(e.target.value)}
                        className="w-full rounded-md border border-[#E2E8F0] bg-white pl-8 pr-3 py-2 text-[13px] text-[#181c1e] focus:outline-none focus:ring-2 focus:ring-[#103633]/30 focus:border-[#103633] transition-all"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Repeat Frequency */}
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#718096] mb-2">
                  Repeat
                </div>
                <div className="flex gap-2 flex-wrap">
                  {(['ONCE', 'WEEKLY', 'MONTHLY'] as FreqType[]).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setFrequency(f)}
                      className={cn(
                        'px-3.5 py-1.5 rounded-full text-[12px] font-semibold border transition-all',
                        frequency === f
                          ? 'bg-[#103633] text-white border-[#103633]'
                          : 'bg-white text-[#718096] border-[#E2E8F0] hover:border-[#103633] hover:text-[#103633]',
                      )}
                    >
                      {FREQ_LABELS[f]}
                    </button>
                  ))}
                </div>
              </div>

              {/* Interval */}
              {frequency !== 'ONCE' && (
                <div className="flex items-center gap-2">
                  <span className="text-[13px] text-[#718096]">Every</span>
                  <input
                    id="recurrence-interval"
                    type="number"
                    min={1}
                    max={52}
                    value={interval}
                    onChange={(e) => setIntervalVal(Number(e.target.value))}
                    className="w-16 rounded-md border border-[#E2E8F0] bg-white px-2 py-1.5 text-[13px] text-center text-[#181c1e] focus:outline-none focus:ring-2 focus:ring-[#103633]/30 focus:border-[#103633] transition-all"
                  />
                  <span className="text-[13px] text-[#718096]">{intervalLabel}{interval > 1 ? 's' : ''}</span>
                </div>
              )}

              {/* Days of Week (WEEKLY only) */}
              {frequency === 'WEEKLY' && (
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#718096] mb-2">
                    On
                  </div>
                  <div className="flex gap-1.5">
                    {WEEKDAYS.map((d, i) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => toggleWeekday(i)}
                        className={cn(
                          'w-9 h-9 rounded-full text-[12px] font-semibold border transition-all',
                          byWeekday.has(i)
                            ? 'bg-[#103633] text-white border-[#103633]'
                            : 'bg-white text-[#718096] border-[#E2E8F0] hover:border-[#103633] hover:text-[#103633]',
                        )}
                      >
                        {d[0]}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Monthly Day */}
              {frequency === 'MONTHLY' && (
                <div className="flex items-center gap-2">
                  <span className="text-[13px] text-[#718096]">On day</span>
                  <input
                    type="number"
                    min={1}
                    max={31}
                    value={byMonthDay}
                    onChange={(e) => setByMonthDay(e.target.value)}
                    placeholder="1–31"
                    className="w-20 rounded-md border border-[#E2E8F0] bg-white px-2 py-1.5 text-[13px] text-center text-[#181c1e] focus:outline-none focus:ring-2 focus:ring-[#103633]/30 focus:border-[#103633] transition-all"
                  />
                  <span className="text-[13px] text-[#718096]">of each month</span>
                </div>
              )}


              {/* Summary Pill Preview */}
              {summaryParts.length > 0 && (
                <div className="p-3 bg-[#F8FAFA] rounded-lg border border-[#EDF2F7]">
                  <div className="flex items-start gap-2 text-[12px] text-[#103633] font-medium">
                    <Clock size={14} className="mt-0.5 flex-shrink-0" />
                    <span className="leading-relaxed">{summaryParts.join(' · ')}</span>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-3.5 border-t border-[#EDF2F7] bg-[#FAFCFC] flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  setShowRecurrenceModal(false);
                  handleClearSelection();
                }}
                className="px-3.5 py-2 text-[12px] font-medium text-red-600 hover:bg-red-50 rounded-md transition-colors"
              >
                Clear Selection
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowRecurrenceModal(false)}
                  className="px-4 py-2 text-[12px] font-medium text-[#718096] border border-[#E2E8F0] rounded-md hover:bg-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleApplyRule}
                  className="flex items-center gap-1.5 px-5 py-2 text-[12px] font-bold text-white bg-[#103633] rounded-md hover:bg-[#164844] shadow-sm transition-all"
                >
                  <Check size={14} />
                  Save &amp; Apply Rule
                </button>
              </div>
            </div>
          </div>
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
      id: Date.now().toString(),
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
  const [newRole, setNewRole] = useState('');
  const [newResponsibility, setNewResponsibility] = useState('');

  // Only people of the club can be assigned (the server rejects anyone else), and each one only once.
  const assignable = clubMembers.filter((m) => !contributors.some((c) => c.userId === m.id));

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
        role: newRole.trim() || 'CONTRIBUTOR',
        responsibility: newResponsibility.trim(),
        color,
      },
    ]);

    setSelectedUserId('');
    setNewRole('');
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
              placeholder="Role…"
              value={newRole}
              onChange={(e) => setNewRole(e.target.value)}
              className="w-36 text-[12px] bg-transparent border-b border-[#103633] outline-none pb-0.5"
            />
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
                setNewRole('');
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

export default function CreateEventPage() {
  const navigate = useNavigate();

  const { user } = useAuthStore();
  // The plan follows the fiscal year selected in the header (?fiscalYearId=).
  const { fiscalYearId: targetedFiscalYearId } = useTargetedFiscalYear();
  const { plan: activePlan, draftVersion, fiscalYear: selectedFiscalYear, noPlanForRequestedYear } = useActiveBudgetPlan(
    user?.clubId,
    { fiscalYearId: targetedFiscalYearId },
  );
  const { data: clubMembers } = useGetClubMembers(user?.clubId || undefined);
  const saveEventSetup = useSaveEventSetup();
  const previewRecurrence = usePreviewRecurrence();

  // Edit mode (/planning/events/:eventId/edit): everything starts from what the server has.
  const { eventId: editEventId } = useParams<{ eventId: string }>();
  const isEdit = Boolean(editEventId);
  const editEvent = useGetEvent(editEventId);
  const editRules = useGetRecurrenceRules(editEventId ? [editEventId] : []);
  const editAgenda = useGetAgendaItems(editEventId ? [editEventId] : []);
  const editContributors = useGetContributorAssignments(editEventId ? [editEventId] : []);
  const editVersion = useGetVersionDetail(editEvent.data?.budgetPlanVersionId);
  const editPlan = useGetBudgetPlan(editVersion.data?.budgetPlanId);

  // Always the ids the server resolved: ids in the URL can be stale (e.g. after the database was reset).
  // New events go to the DRAFT version; an existing event lives in its own version.
  const versionId = isEdit ? editEvent.data?.budgetPlanVersionId : draftVersion?.id;
  const fiscalYearId = isEdit ? editPlan.data?.fiscalYearId : activePlan?.fiscalYearId;
  // A submitted version can no longer be changed
  const isLocked = isEdit && editVersion.data !== undefined && editVersion.data.status !== 'DRAFT';

  const [initialRule, setInitialRule] = useState<InitialRule | undefined>(undefined);
  const [hydrated, setHydrated] = useState(!isEdit);

  const [pageStep, setPageStep] = useState<'SETUP' | 'BREAKDOWN'>('SETUP');
  const [occurrences, setOccurrences] = useState<Occurrence[] | undefined>(undefined);
  const [createdEvent, setCreatedEvent] = useState<EventDto | null>(null);

  // Form states
  const [basicInfo, setBasicInfo] = useState<BasicInfo>({
    imageUrl: null,
    title: '',
    description: '',
    location: '',
    participants: '',
  });

  const [recurrenceConfig, setRecurrenceConfig] = useState<RecurrenceConfig>({
    frequency: 'WEEKLY',
    interval: 1,
    byWeekday: new Set(),
    byMonthDay: '',
    seriesStart: '',
    seriesEnd: '',
    sessionStartTime: null,
    sessionEndTime: null,
    durationMinutes: null,
    isRuleActive: false,
  });

  const [agendaItems, setAgendaItems] = useState<AgendaItem[]>([]);

  const [contributors, setContributors] = useState<Contributor[]>([]);

  // Edit mode: fill the form once everything has loaded.
  useEffect(() => {
    if (!isEdit || hydrated) return;
    const event = editEvent.data;
    if (!event || !editRules.data || !editAgenda.data || !editContributors.data) return;
    if (user?.clubId && !clubMembers) return; // names of the contributors

    const rule = editRules.data[0];
    setBasicInfo({
      imageUrl: event.avatarUrl,
      title: event.title,
      description: event.description ?? '',
      location: event.location,
      participants: String(event.expectedParticipants),
    });
    if (rule) {
      setInitialRule({
        frequency: (rule.frequency === 'DAILY' ? 'WEEKLY' : rule.frequency) as FreqType,
        interval: rule.interval,
        byWeekday: (rule.byWeekday ?? []).map((d) => d - 1), // 1..7 -> 0..6
        byMonthDay: rule.byMonthDay?.[0] != null ? String(rule.byMonthDay[0]) : '',
        seriesStart: rule.seriesStartDate,
        seriesEnd: rule.seriesEndDate,
        startTime: rule.sessionStartTime,
        durationMinutes: rule.sessionDurationMinutes,
      });
    }

    const agenda: AgendaItem[] = editAgenda.data.map((a) => ({
      id: a.id,
      timeStart: a.startTime.slice(0, 5),
      timeEnd: a.endTime.slice(0, 5),
      activity: a.activity,
      description: '',
    }));
    setAgendaItems(agenda);

    const team: Contributor[] = editContributors.data.map((c, i) => {
      const name = clubMembers?.find((m) => m.id === c.userId)?.name ?? 'Unknown member';
      return {
        id: c.userId,
        userId: c.userId,
        initials: name.split(' ').slice(-2).map((w) => w[0]).join('').toUpperCase(),
        name,
        role: c.role,
        responsibility: c.responsibility ?? '',
        color: COLORS[i % COLORS.length],
      };
    });
    setContributors(team);

    // The next save updates this event (and syncs the lists) instead of creating a new one.
    saveEventSetup.seed({
      event,
      ruleId: rule?.id ?? '',
      agenda: Object.fromEntries(agenda.map((a) => [a.id, a.id])),
      contributors: Object.fromEntries(editContributors.data.map((c) => [c.userId, c.id])),
    });
    setCreatedEvent(event);
    setHydrated(true);
  }, [isEdit, hydrated, editEvent.data, editRules.data, editAgenda.data, editContributors.data, clubMembers]);

  const breakdownSaveRef = useRef<() => Promise<void>>(null);

  // The budget step is mounted on its first visit and then kept (hidden when not shown).
  const [breakdownMounted, setBreakdownMounted] = useState(false);
  useEffect(() => {
    if (pageStep === 'BREAKDOWN') setBreakdownMounted(true);
  }, [pageStep]);

  // Override <main> so this page can manage its own scroll
  useEffect(() => {
    const mainEl = document.querySelector('main');
    if (!mainEl) return;
    const prev = {
      overflow: mainEl.style.overflow,
      padding: mainEl.style.padding,
      display: mainEl.style.display,
      flexDirection: mainEl.style.flexDirection,
    };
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

  // Back to the Setup Plan screen of the same fiscal year.
  const goToSetupPlan = () => {
    const id = (isEdit ? fiscalYearId : selectedFiscalYear?.id) ?? targetedFiscalYearId;
    navigate(id ? `/planning/budget?fiscalYearId=${id}` : '/planning/budget');
  };

  // Action: Step 1 -> Step 2
  const handleContinueToBreakdown = async () => {
    // 1. Validation
    if (!basicInfo.title.trim()) {
      toast.error('Please enter the event title!');
      return;
    }
    if (!basicInfo.location.trim()) {
      toast.error('Please enter the location / venue!');
      return;
    }
    const participants = Number(basicInfo.participants);
    if (!participants || participants <= 0) {
      toast.error('Expected participants must be greater than 0!');
      return;
    }
    if (!recurrenceConfig.isRuleActive) {
      toast.error('Please setup and apply the recurrence rule!');
      return;
    }
    if (!recurrenceConfig.seriesStart || (recurrenceConfig.frequency !== 'ONCE' && !recurrenceConfig.seriesEnd)) {
      toast.error('Please select both Start Date and End Date for the recurrence series.');
      return;
    }

    // 2. Resolve versionId
    // A submitted version cannot change: go and look at its budget without saving anything.
    if (isLocked) {
      setPageStep('BREAKDOWN');
      return;
    }
    if (user?.roleName !== 'CLUB_OWNER') {
      toast.error('Only a Club Owner can create events. Sign in with a club owner account.');
      return;
    }
    if (!versionId) {
      toast.error(
        noPlanForRequestedYear
          ? `Fiscal year ${selectedFiscalYear?.year} has no budget plan yet (it is created when the Chairman publishes the year).`
          : 'Available budget plan version not found to create event.',
      );
      return;
    }

    // 3. Save: event → recurrence rule → agenda / contributors (vendors belong to the plan, see its Vendors tab)
    try {
      const saved = await saveEventSetup.save({
        versionId,
        event: {
          title: basicInfo.title.trim(),
          description: basicInfo.description.trim() || null,
          location: basicInfo.location.trim(),
          expectedParticipants: participants,
        },
        rule: buildRuleInput(recurrenceConfig),
        agenda: agendaItems.map((a, idx) => ({
          localId: a.id,
          startTime: a.timeStart || '08:00',
          endTime: a.timeEnd || '09:00',
          activity: a.activity || 'Activity',
          sortOrder: idx,
        })),
        contributors: contributors
          .filter((c): c is Contributor & { userId: string } => Boolean(c.userId))
          .map((c) => ({
            localId: c.id,
            userId: c.userId,
            role: c.role || 'CONTRIBUTOR',
            responsibility: c.responsibility || null,
          })),
      });
      setCreatedEvent(saved.event);
      toast.success('Event information saved! Proceeding to budget breakdown.');
      setPageStep('BREAKDOWN');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to save event.'));
    }
  };

  // Action: Step 2 finish & save
  const handleFinishAndSave = async () => {
    if (breakdownSaveRef.current) {
      await breakdownSaveRef.current();
    } else {
      goToSetupPlan();
    }
  };

  return (
    <div className="flex flex-col flex-1 min-h-0 overflow-hidden bg-[#F6FAFA]">
      {/* Page header — persistent across both Event Info and Budget Breakdown steps */}
      <div className="flex-shrink-0 px-8 pt-5 pb-0 bg-white border-b border-[#EDF2F7] shadow-xs z-20">
        <p className="text-[11px] text-[#718096] tracking-wide">
          Planning &nbsp;/&nbsp; Events &nbsp;/&nbsp;{' '}
          <span className="font-semibold text-[#103633]">{isEdit ? 'Edit Event' : 'New Event'}</span>
        </p>
        <div className="flex items-center justify-between mt-1">
          <h1 className="text-[22px] font-bold tracking-tight text-[#181c1e]">
            {pageStep === 'SETUP'
              ? isEdit ? 'Edit Event & Schedule Setup' : 'Create New Event & Schedule Setup'
              : isEdit ? 'Edit Event & Budget Breakdown' : 'Create New Event & Budget Breakdown'}
          </h1>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="px-4 py-2 text-[13px] font-medium text-[#718096] border border-[#E2E8F0] rounded-md hover:bg-[#F7FAFA] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            {pageStep === 'SETUP' ? (
              <button
                type="button"
                id="continue-to-breakdown-btn"
                onClick={handleContinueToBreakdown}
                disabled={saveEventSetup.isPending}
                className={cn(
                  "flex items-center gap-2 px-5 py-2 text-[13px] font-bold text-white bg-[#103633] rounded-md hover:bg-[#164844] shadow-xs transition-all cursor-pointer",
                  saveEventSetup.isPending && "opacity-60 cursor-not-allowed"
                )}
              >
                {saveEventSetup.isPending ? (
                  <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : null}
                Continue to Budget Breakdown
                <ArrowRight size={14} />
              </button>
            ) : (
              <button
                type="button"
                id="finish-save-event-btn"
                onClick={handleFinishAndSave}
                disabled={isLocked}
                title={isLocked ? 'This plan has been submitted and can no longer be edited' : undefined}
                className={cn(
                  'flex items-center gap-2 px-5 py-2 text-[13px] font-bold text-white rounded-md shadow-xs transition-all',
                  isLocked ? 'bg-[#A0AEC0] cursor-not-allowed' : 'bg-[#103633] hover:bg-[#164844] cursor-pointer',
                )}
              >
                <Check size={14} strokeWidth={2.5} />
                Finish &amp; Save Event
              </button>
            )}
          </div>
        </div>

        {/* ── STEP NAVIGATION BAR / TAB BAR ── */}
        <div className="flex items-center gap-8 mt-4 border-t border-[#EDF2F7] pt-2">
          <button
            type="button"
            onClick={() => setPageStep('SETUP')}
            className={cn(
              'group flex items-center gap-2.5 pb-2.5 px-1 text-[13px] font-bold border-b-2 transition-all cursor-pointer',
              pageStep === 'SETUP'
                ? 'border-[#103633] text-[#103633]'
                : 'border-transparent text-[#718096] hover:text-[#181c1e] hover:border-[#CBD5E0]'
            )}
          >
            <span
              className={cn(
                'w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-extrabold transition-colors',
                pageStep === 'SETUP'
                  ? 'bg-[#103633] text-white shadow-2xs'
                  : 'bg-[#EDF2F7] text-[#718096] group-hover:bg-[#E2E8F0]'
              )}
            >
              1
            </span>
            <span>Event Info &amp; Schedule</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (createdEvent || basicInfo.title.trim()) {
                setPageStep('BREAKDOWN');
              } else {
                toast.error('Please complete event setup first.');
              }
            }}
            className={cn(
              'group flex items-center gap-2.5 pb-2.5 px-1 text-[13px] font-bold border-b-2 transition-all cursor-pointer',
              pageStep === 'BREAKDOWN'
                ? 'border-[#103633] text-[#103633]'
                : 'border-transparent text-[#718096] hover:text-[#181c1e] hover:border-[#CBD5E0]'
            )}
          >
            <span
              className={cn(
                'w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-extrabold transition-colors',
                pageStep === 'BREAKDOWN'
                  ? 'bg-[#103633] text-white shadow-2xs'
                  : 'bg-[#EDF2F7] text-[#718096] group-hover:bg-[#E2E8F0]'
              )}
            >
              2
            </span>
            <span>Budget Items &amp; Breakdown</span>
          </button>
        </div>
      </div>

      {/* ── Page Content by Step ──
          Both steps stay mounted and the inactive one is only hidden, so nothing is lost when switching:
          the calendar selection, the applied rule, the open add-forms and the unsaved budget lines. */}
      <div
        className={cn(
          pageStep === 'SETUP' ? 'flex-1 overflow-y-auto px-6 py-6 bg-[#F6FAFA]' : 'hidden',
        )}
      >
          {isLocked && (
            <div className="mb-4 rounded-md border border-[#FBD38D] bg-[#FFFAF0] px-4 py-3 text-[13px] text-[#9C4221]">
              This version has been submitted and can no longer be edited.
            </div>
          )}
          {!hydrated && (
            <div className="flex items-center gap-2 py-10 text-[13px] text-[#718096]">
              <span className="size-4 border-2 border-[#103633] border-t-transparent rounded-full animate-spin" />
              Loading event…
            </div>
          )}
          <div className={cn('flex flex-col gap-6', !hydrated && 'hidden')}>
            <BasicInformationSection
              data={basicInfo}
              onChange={(patch) => setBasicInfo((prev) => ({ ...prev, ...patch }))}
            />
            {/* Mounted once the saved rule is known, so it can start from it */}
            {hydrated && (
            <RecurrenceSection
              initialRule={initialRule}
              onOccurrencesChange={setOccurrences}
              onConfigChange={setRecurrenceConfig}
              previewRule={
                fiscalYearId
                  ? (config) =>
                      previewRecurrence.mutateAsync({ fiscalYearId, rule: buildRuleInput(config) })
                  : undefined
              }
            />
            )}
            <AgendaSection
              items={agendaItems}
              onChange={setAgendaItems}
            />
            <ContributorsSection
              contributors={contributors}
              onChange={setContributors}
              clubMembers={clubMembers}
            />
          </div>
      </div>

      {breakdownMounted && (
        <div className={cn(pageStep === 'BREAKDOWN' ? 'flex flex-col flex-1 min-h-0' : 'hidden')}>
        <BudgetBreakdownView
          eventId={createdEvent?.id}
          eventName={createdEvent?.title || basicInfo.title || (isEdit ? 'Event' : 'New Event')}
          onBackToSetup={() => setPageStep('SETUP')}
          onConfirm={goToSetupPlan}
          onRegisterSave={(saveFn) => {
            breakdownSaveRef.current = saveFn;
          }}
          versionId={versionId}
          expectedParticipants={Number(basicInfo.participants) || undefined}
          readOnly={isLocked}
          hideHeaderBreadcrumb
          occurrences={occurrences}
        />
        </div>
      )}
    </div>
  );
}
