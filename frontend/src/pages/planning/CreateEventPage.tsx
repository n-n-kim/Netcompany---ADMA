import { useState, useRef, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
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
  useGetBudgetPlans,
  useGetClubMembers,
  useCreateEvent,
} from '@/features/budget-planning';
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
  color: string;
}

export interface Vendor {
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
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

function RecurrenceSection({
  onOccurrencesChange,
  onConfigChange,
}: {
  onOccurrencesChange?: (occs: Occurrence[] | undefined) => void;
  onConfigChange?: (config: RecurrenceConfig) => void;
} = {}) {
  // ── Navigation & View Mode state ──
  const [currentDate, setCurrentDate] = useState<Date>(new Date()); // today
  const [viewMode, setViewMode] = useState<'week' | 'day'>('week');
  const today = new Date();
  const [miniDate, setMiniDate] = useState<Date>(new Date(today.getFullYear(), today.getMonth(), 1)); // current month

  // ── Drag & Selection state ──
  const [dragDayIdx, setDragDayIdx] = useState<number | null>(null);
  const [dragDateObj, setDragDateObj] = useState<Date | null>(null);
  const [selLo, setSelLo] = useState<number | null>(null);
  const [selHi, setSelHi] = useState<number | null>(null);
  const [anchor, setAnchor] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [hoverDayIdx, setHoverDayIdx] = useState<number | null>(null);
  const [hoverSlot, setHoverSlot] = useState<number | null>(null);

  // ── Modals & Activation state ──
  const [showRecurrenceModal, setShowRecurrenceModal] = useState(false);
  const [isRuleActive, setIsRuleActive] = useState(false);

  // ── Recurrence config state ──
  const [frequency, setFrequency] = useState<FreqType>('WEEKLY');
  const [interval, setIntervalVal] = useState(1);
  const [byWeekday, setByWeekday] = useState<Set<number>>(new Set());
  const [byMonthDay, setByMonthDay] = useState('');
  const [seriesStart, setSeriesStart] = useState(() => formatDateStr(new Date()));
  const [seriesEnd, setSeriesEnd] = useState('');

  const gridRef = useRef<HTMLDivElement>(null);

  // Auto scroll to 8 AM on mount
  useEffect(() => {
    if (gridRef.current) {
      gridRef.current.scrollTop = 8 * 48; // 8:00 AM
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
  const handlePrev = () => {
    setCurrentDate((prev) => {
      const next = new Date(prev);
      if (viewMode === 'week') {
        next.setDate(next.getDate() - 7);
      } else {
        next.setDate(next.getDate() - 1);
      }
      return next;
    });
  };

  const handleNext = () => {
    setCurrentDate((prev) => {
      const next = new Date(prev);
      if (viewMode === 'week') {
        next.setDate(next.getDate() + 7);
      } else {
        next.setDate(next.getDate() + 1);
      }
      return next;
    });
  };

  const handleToday = () => {
    const today = new Date();
    setCurrentDate(today);
    setMiniDate(new Date(today.getFullYear(), today.getMonth(), 1));
  };

  // Mini Calendar Navigation
  const handleMiniPrev = () => {
    setMiniDate((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };

  const handleMiniNext = () => {
    setMiniDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  const handleSelectMiniDay = (d: Date) => {
    setCurrentDate(new Date(d));
  };

  // ── Derived selection values ──
  const sessionStartTime = selLo !== null ? slotToTimeStr(selLo) : null;
  const durationMinutes = selLo !== null && selHi !== null
    ? (selHi - selLo + 1) * SLOT_MINUTES
    : null;
  const sessionEndSlot = selHi !== null ? selHi + 1 : null;
  const sessionEndTime = sessionEndSlot !== null ? slotToTimeStr(sessionEndSlot % 48) : null;
  const crossesMidnight = sessionEndSlot !== null && sessionEndSlot >= 48;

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
        setByWeekday(new Set([weekday]));
        setSeriesStart(formatDateStr(dragDateObj));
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

  const handleApplyRule = () => {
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
    onConfigChange?.({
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
    });
    toast.success(`Recurrence rule saved and applied (${generated.length} sessions)!`);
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

                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleSelectMiniDay(item.dateObj)}
                      className={cn(
                        'w-6 h-6 mx-auto rounded-full text-[11px] flex items-center justify-center transition-all',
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
  clubMembers?: any[];
}) {
  const [showAdd, setShowAdd] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState('');

  const addContributor = () => {
    let finalName = newName.trim();
    let finalUserId: string | undefined = undefined;

    if (selectedUserId) {
      const found = clubMembers.find((m) => m.id === selectedUserId);
      if (found) {
        finalName = found.name;
        finalUserId = found.id;
      }
    }

    if (!finalName) return;

    const initials = finalName
      .split(' ')
      .slice(-2)
      .map((w: string) => w[0])
      .join('')
      .toUpperCase();
    const color = COLORS[contributors.length % COLORS.length];

    onChange([
      ...contributors,
      {
        id: finalUserId || Date.now().toString(),
        userId: finalUserId,
        initials,
        name: finalName,
        role: newRole.trim() || 'CONTRIBUTOR',
        color,
      },
    ]);

    setNewName('');
    setSelectedUserId('');
    setNewRole('');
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
            {clubMembers.length > 0 && (
              <select
                value={selectedUserId}
                onChange={(e) => {
                  setSelectedUserId(e.target.value);
                  const m = clubMembers.find((mem) => mem.id === e.target.value);
                  if (m) setNewName(m.name);
                }}
                className="text-[12px] bg-white border border-[#CBD5E0] rounded px-2 py-1 outline-none"
              >
                <option value="">-- Select club member --</option>
                {clubMembers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.roleName || m.email})
                  </option>
                ))}
              </select>
            )}
            <input
              autoFocus
              placeholder="Full name…"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="w-32 text-[12px] bg-transparent border-b border-[#103633] outline-none pb-0.5"
            />
            <input
              placeholder="Role…"
              value={newRole}
              onChange={(e) => setNewRole(e.target.value)}
              className="w-36 text-[12px] bg-transparent border-b border-[#103633] outline-none pb-0.5"
            />
            <button
              type="button"
              onClick={addContributor}
              className="text-[12px] font-semibold text-[#103633] hover:underline"
            >
              Add
            </button>
            <button
              type="button"
              onClick={() => {
                setShowAdd(false);
                setSelectedUserId('');
                setNewName('');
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

// ─── Section 5: Event Vendors ─────────────────────────────────────────────────

function VendorsSection({
  vendors,
  onChange,
}: {
  vendors: Vendor[];
  onChange: (vendors: Vendor[]) => void;
}) {
  const [quickVendor, setQuickVendor] = useState({
    name: '',
    phone: '',
    email: '',
    address: '',
  });

  const addVendor = () => {
    if (!quickVendor.name.trim()) return;
    onChange([
      ...vendors,
      { id: Date.now().toString(), ...quickVendor },
    ]);
    setQuickVendor({ name: '', phone: '', email: '', address: '' });
  };

  const removeVendor = (id: string) => {
    onChange(vendors.filter((v) => v.id !== id));
  };

  return (
    <Section
      number={5}
      title="Event Vendors"
      action={
        <button
          type="button"
          onClick={addVendor}
          className="flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-semibold text-white bg-[#103633] rounded-md hover:bg-[#164844] transition-colors"
        >
          <Save size={13} />
          + Add Vendor
        </button>
      }
    >
      {/* Table header */}
      <div className="grid grid-cols-[28px_2fr_1.5fr_2fr_2fr_80px] gap-3 px-3 py-2 bg-[#F7FAFA] rounded-t-md border border-[#EDF2F7] border-b-0">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#718096]">#</span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#718096]">Vendor Name</span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#718096]">Contact Phone</span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#718096]">Email Address</span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#718096]">Physical Address</span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#718096] text-right">Actions</span>
      </div>

      <div className="border border-[#EDF2F7] rounded-b-md divide-y divide-[#EDF2F7]">
        {vendors.map((vendor, idx) => (
          <div
            key={vendor.id}
            className="grid grid-cols-[28px_2fr_1.5fr_2fr_2fr_80px] gap-3 px-3 py-3 items-center hover:bg-[#F7FAFA] transition-colors"
          >
            <span className="text-[11px] font-mono text-[#718096]">
              {String(idx + 1).padStart(2, '0')}
            </span>
            <span className="text-[13px] font-semibold text-[#181c1e]">{vendor.name}</span>
            <span className="text-[13px] text-[#434847]">{vendor.phone || '—'}</span>
            <span className="text-[13px] text-[#0070BB]">{vendor.email || '—'}</span>
            <span className="text-[12px] text-[#718096]">{vendor.address || '—'}</span>
            <div className="flex items-center gap-1.5 justify-end">
              <button
                type="button"
                className="p-1.5 rounded text-[#718096] hover:text-[#103633] hover:bg-[#EEF5F4] transition-colors"
              >
                <Pencil size={13} />
              </button>
              <button
                type="button"
                onClick={() => removeVendor(vendor.id)}
                className="p-1.5 rounded text-[#718096] hover:text-red-500 hover:bg-red-50 transition-colors"
              >
                <Trash2 size={13} />
              </button>
            </div>
          </div>
        ))}

        {/* Quick Add Vendor Row */}
        <div className="px-3 py-3 bg-[#F7FAFA]">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-[#718096] mb-2">
            Quick Add Vendor Record
          </div>
          <div className="grid grid-cols-[2fr_1.5fr_2fr_2fr_80px] gap-2">
            <input
              placeholder="Vendor Name *"
              value={quickVendor.name}
              onChange={(e) => setQuickVendor((p) => ({ ...p, name: e.target.value }))}
              className="rounded border border-[#E2E8F0] px-2 py-1.5 text-[12px] bg-white focus:outline-none focus:border-[#103633] transition-colors"
            />
            <input
              placeholder="Phone (Optional)"
              value={quickVendor.phone}
              onChange={(e) => setQuickVendor((p) => ({ ...p, phone: e.target.value }))}
              className="rounded border border-[#E2E8F0] px-2 py-1.5 text-[12px] bg-white focus:outline-none focus:border-[#103633] transition-colors"
            />
            <input
              placeholder="Email (Optional)"
              value={quickVendor.email}
              onChange={(e) => setQuickVendor((p) => ({ ...p, email: e.target.value }))}
              className="rounded border border-[#E2E8F0] px-2 py-1.5 text-[12px] bg-white focus:outline-none focus:border-[#103633] transition-colors"
            />
            <input
              placeholder="Address (Optional)"
              value={quickVendor.address}
              onChange={(e) => setQuickVendor((p) => ({ ...p, address: e.target.value }))}
              className="rounded border border-[#E2E8F0] px-2 py-1.5 text-[12px] bg-white focus:outline-none focus:border-[#103633] transition-colors"
            />
            <button
              type="button"
              onClick={addVendor}
              className="px-3 py-1.5 text-[12px] font-semibold text-white bg-[#103633] rounded hover:bg-[#164844] transition-colors"
            >
              Add
            </button>
          </div>
        </div>
      </div>
    </Section>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function CreateEventPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const paramVersionId = searchParams.get('versionId');
  const paramFiscalYearId = searchParams.get('fiscalYearId');

  const { user } = useAuthStore();
  const { data: budgetPlans } = useGetBudgetPlans(user?.clubId ? { clubId: user.clubId } : undefined);
  const { data: clubMembers } = useGetClubMembers(user?.clubId || undefined);
  const createEventMutation = useCreateEvent();

  // Resolved versionId
  const activePlan = budgetPlans && budgetPlans.length > 0 ? budgetPlans[0] : null;
  const versionId = paramVersionId || activePlan?.draftVersionId || activePlan?.latestSubmittedVersionId;

  const [pageStep, setPageStep] = useState<'SETUP' | 'BREAKDOWN'>('SETUP');
  const [occurrences, setOccurrences] = useState<Occurrence[] | undefined>(undefined);
  const [createdEvent, setCreatedEvent] = useState<any>(null);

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

  const [vendors, setVendors] = useState<Vendor[]>([]);

  const breakdownSaveRef = useRef<() => Promise<void>>(null);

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
    if (!recurrenceConfig.seriesStart || !recurrenceConfig.seriesEnd) {
      toast.error('Please select both Start Date and End Date for the recurrence series.');
      return;
    }

    // 2. Resolve versionId
    if (!versionId) {
      toast.error('Available budget plan version not found to create event.');
      return;
    }

    // 3. Build payload
    const payload = {
      title: basicInfo.title.trim(),
      description: basicInfo.description.trim() || null,
      avatarUrl: null, // Image upload is optional/not mandatory
      location: basicInfo.location.trim(),
      expectedParticipants: participants,
      sortOrder: 0,
      recurrenceRule: {
        frequency: recurrenceConfig.frequency,
        interval: recurrenceConfig.interval,
        byWeekday:
          recurrenceConfig.frequency === 'WEEKLY'
            ? Array.from(recurrenceConfig.byWeekday).map((w) => w + 1) // 0..6 (Mon..Sun) -> 1..7
            : null,
        byMonthDay:
          recurrenceConfig.frequency === 'MONTHLY' && recurrenceConfig.byMonthDay
            ? [Number(recurrenceConfig.byMonthDay)]
            : null,
        seriesStartDate: recurrenceConfig.seriesStart,
        seriesEndDate: recurrenceConfig.seriesEnd,
        sessionStartTime: recurrenceConfig.sessionStartTime || '08:00',
        sessionDurationMinutes: recurrenceConfig.durationMinutes || 120,
        timezone: 'Asia/Ho_Chi_Minh',
      },
      agendaItems: agendaItems.map((a, idx) => ({
        startTime: a.timeStart || '08:00',
        endTime: a.timeEnd || '09:00',
        activity: a.activity || 'Activity',
        sortOrder: idx,
      })),
      vendors: vendors.map((v, idx) => ({
        name: v.name,
        phone: v.phone || null,
        email: v.email || null,
        address: v.address || null,
        sortOrder: idx,
      })),
      contributors: contributors
        .filter((c) => c.userId && /^[0-9a-fA-F-]{36}$/.test(c.userId))
        .map((c) => ({
          userId: c.userId!,
          role: c.role || 'CONTRIBUTOR',
          responsibility: null,
        })),
    };

    try {
      const res = await createEventMutation.mutateAsync({
        versionId,
        body: payload,
      });
      setCreatedEvent(res);
      toast.success('Event information saved! Proceeding to budget breakdown.');
      setPageStep('BREAKDOWN');
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Failed to create event.';
      toast.error(Array.isArray(msg) ? msg.join(', ') : msg);
    }
  };

  // Action: Step 2 finish & save
  const handleFinishAndSave = async () => {
    if (breakdownSaveRef.current) {
      await breakdownSaveRef.current();
    } else {
      navigate('/planning');
    }
  };

  return (
    <div className="flex flex-col flex-1 min-h-0 overflow-hidden bg-[#F6FAFA]">
      {/* Page header — persistent across both Event Info and Budget Breakdown steps */}
      <div className="flex-shrink-0 px-8 pt-5 pb-0 bg-white border-b border-[#EDF2F7] shadow-xs z-20">
        <p className="text-[11px] text-[#718096] tracking-wide">
          Planning &nbsp;/&nbsp; Events &nbsp;/&nbsp;{' '}
          <span className="font-semibold text-[#103633]">New Event</span>
        </p>
        <div className="flex items-center justify-between mt-1">
          <h1 className="text-[22px] font-bold tracking-tight text-[#181c1e]">
            {pageStep === 'SETUP'
              ? 'Create New Event & Schedule Setup'
              : 'Create New Event & Budget Breakdown'}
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
                disabled={createEventMutation.isPending}
                className={cn(
                  "flex items-center gap-2 px-5 py-2 text-[13px] font-bold text-white bg-[#103633] rounded-md hover:bg-[#164844] shadow-xs transition-all cursor-pointer",
                  createEventMutation.isPending && "opacity-60 cursor-not-allowed"
                )}
              >
                {createEventMutation.isPending ? (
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
                className="flex items-center gap-2 px-5 py-2 text-[13px] font-bold text-white bg-[#103633] rounded-md hover:bg-[#164844] shadow-xs transition-all cursor-pointer"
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

      {/* ── Page Content by Step ── */}
      {pageStep === 'SETUP' ? (
        <div className="flex-1 overflow-y-auto px-6 py-6 bg-[#F6FAFA]">
          <div className="flex flex-col gap-6">
            <BasicInformationSection
              data={basicInfo}
              onChange={(patch) => setBasicInfo((prev) => ({ ...prev, ...patch }))}
            />
            <RecurrenceSection
              onOccurrencesChange={setOccurrences}
              onConfigChange={setRecurrenceConfig}
            />
            <AgendaSection
              items={agendaItems}
              onChange={setAgendaItems}
            />
            <ContributorsSection
              contributors={contributors}
              onChange={setContributors}
              clubMembers={clubMembers}
            />
            <VendorsSection
              vendors={vendors}
              onChange={setVendors}
            />
          </div>
        </div>
      ) : (
        <BudgetBreakdownView
          eventId={createdEvent?.id}
          eventName={createdEvent?.title || basicInfo.title || 'New Event'}
          onBackToSetup={() => setPageStep('SETUP')}
          onConfirm={() => navigate('/planning')}
          onRegisterSave={(saveFn) => {
            breakdownSaveRef.current = saveFn;
          }}
          availableVendors={vendors.map((v) => v.name)}
          hideHeaderBreadcrumb
          occurrences={occurrences}
        />
      )}
    </div>
  );
}
