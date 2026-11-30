import { useMemo, useState } from 'react';
import {
  Building2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  Info,
  MapPin,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Pill, ProgressBar, Vnd, type PillTone } from '@/components/common/kit';
import { frequencyLabel } from '@/features/budget-planning/utils/buildSetupPlan';
import {
  useClubMembers,
  type OperationEvent,
  type OperationSession,
  type SessionState,
} from './api';
import { CancelSessionButton } from './CancelSessionButton';

/* Calendar of the listed sessions: month or week, a click opens the session card. */

const STATE_STYLE: Record<
  SessionState,
  { label: string; tone: PillTone; chip: string; dot: string }
> = {
  UPCOMING: {
    label: 'Upcoming',
    tone: 'blue',
    chip: 'bg-[#103633] text-white border-l-[3px] border-[#63B3ED]',
    dot: 'bg-[#3182CE]',
  },
  ONGOING: {
    label: 'On-going',
    tone: 'amber',
    chip: 'bg-[#103633] text-white border-l-[3px] border-[#F6AD55]',
    dot: 'bg-[#DD6B20]',
  },
  COMPLETED: {
    label: 'Completed',
    tone: 'green',
    chip: 'bg-[#103633] text-white border-l-[3px] border-[#68D391]',
    dot: 'bg-[#38A169]',
  },
  CANCELLED: {
    label: 'Cancelled',
    tone: 'gray',
    chip: 'border border-dashed border-[#A0AEC0] bg-white text-[#718096] line-through',
    dot: 'border border-dashed border-[#A0AEC0]',
  },
};

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const HOUR_FROM = 6;
const HOUR_TO = 23;
const HOUR_PX = 44;

const pad = (n: number) => String(n).padStart(2, '0');
const isoOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseDay = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const startOfWeek = (d: Date) => addDays(d, -d.getDay());
const hhmm = (t: string | null) => (t ? t.slice(0, 5) : null);
const minutes = (t: string | null) => {
  if (!t) return null;
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};

export type Placed = {
  session: OperationSession;
  event: OperationEvent;
  start: string | null;
  end: string | null;
};

/** Where the calendar opens: the next session to come, else the last one, else today. */
function initialDay(sessions: OperationSession[]): Date {
  const today = isoOf(new Date());
  const next = sessions.find((s) => s.occurrenceDate >= today);
  const pick = next ?? sessions[sessions.length - 1];
  return pick ? parseDay(pick.occurrenceDate) : new Date();
}

export function OperationCalendar({
  events,
  sessions,
  clubName,
  showClub,
  onViewDetail,
}: {
  events: OperationEvent[];
  sessions: OperationSession[];
  clubName: Map<string, string>;
  showClub: boolean;
  /** "View Detail" on the session card */
  onViewDetail: (event: OperationEvent, session: OperationSession) => void;
}) {
  const [mode, setMode] = useState<'month' | 'week'>('month');
  const [anchor, setAnchor] = useState(() => initialDay(sessions));
  const [open, setOpen] = useState<Placed | null>(null);

  const eventById = useMemo(() => new Map(events.map((e) => [e.id, e])), [events]);
  const byDate = useMemo(() => {
    const map = new Map<string, Placed[]>();
    for (const s of sessions) {
      const event = eventById.get(s.eventId);
      if (!event) continue;
      const placed = {
        session: s,
        event,
        start: s.startTime ?? event.startTime,
        end: s.endTime ?? event.endTime,
      };
      map.set(s.occurrenceDate, [...(map.get(s.occurrenceDate) ?? []), placed]);
    }
    for (const list of map.values())
      list.sort((a, b) => (a.start ?? '').localeCompare(b.start ?? ''));
    return map;
  }, [sessions, eventById]);

  const todayIso = isoOf(new Date());
  const step = (n: number) =>
    setAnchor((d) =>
      mode === 'month' ? new Date(d.getFullYear(), d.getMonth() + n, 1) : addDays(d, 7 * n),
    );

  const weekStart = startOfWeek(anchor);
  const title =
    mode === 'month'
      ? anchor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
      : `${weekStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${addDays(
          weekStart,
          6,
        ).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        })}`;

  const select = (placed: Placed) => setOpen(placed);

  return (
    <div className="flex">
      {/* Side: mini calendar with a dot on every day that has sessions */}
      <aside className="hidden w-[264px] shrink-0 flex-col gap-4 border-r border-[#EDF2F7] p-4 lg:flex">
        <MiniCalendar byDate={byDate} selected={anchor} todayIso={todayIso} onPick={setAnchor} />
        <div className="flex flex-col gap-2 border-t border-[#EDF2F7] pt-4 text-[12px] text-text-secondary">
          <p className="text-[10px] font-bold tracking-wider text-text-muted uppercase">
            Session status
          </p>
          {(Object.keys(STATE_STYLE) as SessionState[]).map((st) => (
            <span key={st} className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <span className={cn('size-2.5 rounded-sm', STATE_STYLE[st].dot)} />{' '}
                {STATE_STYLE[st].label}
              </span>
              <span className="font-semibold text-text-primary tabular-nums">
                {sessions.filter((x) => x.state === st).length}
              </span>
            </span>
          ))}
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        {/* Toolbar */}
        <div className="flex items-center justify-between gap-3 border-b border-[#EDF2F7] px-5 py-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAnchor(new Date())}
              className="h-8 rounded-md border border-[#E2E8F0] px-3 text-[12px] font-semibold text-text-secondary hover:border-[#103633] hover:text-[#103633]"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => step(-1)}
              className="rounded-md border border-[#E2E8F0] p-1.5 hover:bg-[#F7FAFA]"
              title="Previous"
            >
              <ChevronLeft size={15} />
            </button>
            <button
              type="button"
              onClick={() => step(1)}
              className="rounded-md border border-[#E2E8F0] p-1.5 hover:bg-[#F7FAFA]"
              title="Next"
            >
              <ChevronRight size={15} />
            </button>
            <span className="ml-2 text-[16px] font-bold text-text-primary">{title}</span>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex rounded-md border border-[#E2E8F0] p-0.5">
              {(['week', 'month'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={cn(
                    'rounded px-3 py-1 text-[12px] font-semibold capitalize',
                    mode === m
                      ? 'bg-[#103633] text-white'
                      : 'text-text-secondary hover:text-[#103633]',
                  )}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
        </div>

        {mode === 'month' ? (
          <MonthGrid
            anchor={anchor}
            byDate={byDate}
            todayIso={todayIso}
            onSelect={select}
            showClub={showClub}
            clubName={clubName}
          />
        ) : (
          <WeekGrid weekStart={weekStart} byDate={byDate} todayIso={todayIso} onSelect={select} />
        )}
      </div>

      {open && (
        <SessionModal
          placed={{ ...open, session: sessions.find((x) => x.id === open.session.id) ?? open.session }}
          club={clubName.get(open.event.clubId)}
          onClose={() => setOpen(null)}
          onViewDetail={() => {
            setOpen(null);
            onViewDetail(open.event, open.session);
          }}
        />
      )}
    </div>
  );
}

// ─── month ───────────────────────────────────────────────────────────────────

function MonthGrid({
  anchor,
  byDate,
  todayIso,
  onSelect,
  showClub,
  clubName,
}: {
  anchor: Date;
  byDate: Map<string, Placed[]>;
  todayIso: string;
  onSelect: (p: Placed) => void;
  showClub: boolean;
  clubName: Map<string, string>;
}) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  const start = startOfWeek(first);
  const weeks = Math.ceil(
    (first.getDay() + new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0).getDate()) / 7,
  );
  const days = Array.from({ length: weeks * 7 }, (_, i) => addDays(start, i));
  const MAX = 3;

  return (
    <div>
      <div className="grid grid-cols-7 border-b border-[#EDF2F7] bg-[#F7FAFA]">
        {WEEKDAYS.map((d) => (
          <span
            key={d}
            className="px-2 py-2 text-[10px] font-bold tracking-wider text-text-muted uppercase"
          >
            {d}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map((day, i) => {
          const iso = isoOf(day);
          const inMonth = day.getMonth() === anchor.getMonth();
          const list = byDate.get(iso) ?? [];
          const showAll = expanded === iso;
          const visible = showAll ? list : list.slice(0, MAX);
          return (
            <div
              key={iso}
              className={cn(
                'flex min-h-[112px] flex-col gap-1 border-r border-b border-[#EDF2F7] p-1.5',
                (i + 1) % 7 === 0 && 'border-r-0',
                !inMonth && 'bg-[#FAFCFC]',
              )}
            >
              <span
                className={cn(
                  'flex size-6 items-center justify-center self-start rounded-full text-[11px] font-semibold',
                  iso === todayIso
                    ? 'bg-[#103633] text-white'
                    : inMonth
                      ? 'text-text-secondary'
                      : 'text-[#CBD5E0]',
                )}
              >
                {day.getDate()}
              </span>
              {visible.map((p) => (
                <button
                  key={p.session.id}
                  type="button"
                  onClick={() => onSelect(p)}
                  className={cn(
                    'w-full rounded px-1.5 py-1 text-left text-[10px] leading-tight hover:opacity-90',
                    STATE_STYLE[p.session.state].chip,
                  )}
                  title={`${p.event.title}${showClub ? ` · ${clubName.get(p.event.clubId) ?? ''}` : ''}`}
                >
                  <span className="block font-semibold">{hhmm(p.start) ?? 'All day'}</span>
                  <span className="block truncate">{p.event.title}</span>
                </button>
              ))}
              {list.length > MAX && (
                <button
                  type="button"
                  onClick={() => setExpanded(showAll ? null : iso)}
                  className="self-start px-1 text-[10px] font-semibold text-[#103633] hover:underline"
                >
                  {showAll ? 'Show less' : `+${list.length - MAX} more`}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── week ────────────────────────────────────────────────────────────────────

function WeekGrid({
  weekStart,
  byDate,
  todayIso,
  onSelect,
}: {
  weekStart: Date;
  byDate: Map<string, Placed[]>;
  todayIso: string;
  onSelect: (p: Placed) => void;
}) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const hours = Array.from({ length: HOUR_TO - HOUR_FROM }, (_, i) => HOUR_FROM + i);
  const top = (min: number) => ((Math.max(min, HOUR_FROM * 60) - HOUR_FROM * 60) / 60) * HOUR_PX;

  return (
    <div className="max-h-[680px] overflow-y-auto">
      <div className="sticky top-0 z-[2] grid grid-cols-[64px_repeat(7,1fr)] border-b border-[#EDF2F7] bg-[#F7FAFA]">
        <span className="px-2 py-2 text-[10px] font-bold tracking-wider text-text-muted uppercase">
          Time
        </span>
        {days.map((d) => {
          const iso = isoOf(d);
          return (
            <span
              key={iso}
              className={cn(
                'border-l border-[#EDF2F7] py-2 text-center',
                iso === todayIso && 'bg-[#EAF1F0]',
              )}
            >
              <span className="block text-[10px] font-bold tracking-wider text-text-muted uppercase">
                {WEEKDAYS[d.getDay()]}
              </span>
              <span
                className={cn(
                  'text-[16px] font-bold',
                  iso === todayIso ? 'text-[#103633]' : 'text-text-primary',
                )}
              >
                {d.getDate()}
              </span>
            </span>
          );
        })}
      </div>
      <div className="grid grid-cols-[64px_repeat(7,1fr)]">
        <div>
          {hours.map((h) => (
            <div
              key={h}
              style={{ height: HOUR_PX }}
              className="border-b border-[#F1F5F5] px-2 pt-1 text-[10px] text-text-muted tabular-nums"
            >
              {pad(h)}:00
            </div>
          ))}
        </div>
        {days.map((d) => {
          const iso = isoOf(d);
          const list = byDate.get(iso) ?? [];
          return (
            <div
              key={iso}
              className={cn(
                'relative border-l border-[#EDF2F7]',
                iso === todayIso && 'bg-[#F7FBFA]',
              )}
            >
              {hours.map((h) => (
                <div key={h} style={{ height: HOUR_PX }} className="border-b border-[#F1F5F5]" />
              ))}
              {list.map((p, i) => {
                const s = minutes(p.start) ?? HOUR_FROM * 60;
                const e = minutes(p.end) ?? s + 60;
                // sessions at the same time sit side by side
                const overlap = list.filter(
                  (q) => (minutes(q.start) ?? 0) < e && (minutes(q.end) ?? 0) > s,
                );
                const lane = overlap.indexOf(p);
                const width = 100 / Math.max(1, overlap.length);
                return (
                  <button
                    key={p.session.id}
                    type="button"
                    onClick={() => onSelect(p)}
                    className={cn(
                      'absolute overflow-hidden rounded px-1.5 py-1 text-left text-[10px] leading-tight shadow-sm hover:opacity-90',
                      STATE_STYLE[p.session.state].chip,
                    )}
                    style={{
                      top: top(s) + 1,
                      height: Math.max(top(e) - top(s) - 2, 22),
                      left: `calc(${lane * width}% + 2px)`,
                      width: `calc(${width}% - 4px)`,
                      zIndex: 1 + i,
                    }}
                  >
                    <span className="block font-semibold">
                      {hhmm(p.start)} – {hhmm(p.end)}
                    </span>
                    <span className="block font-semibold">{p.event.title}</span>
                    {p.event.location && (
                      <span className="block truncate opacity-85">{p.event.location}</span>
                    )}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── mini calendar ───────────────────────────────────────────────────────────

function MiniCalendar({
  byDate,
  selected,
  todayIso,
  onPick,
}: {
  byDate: Map<string, Placed[]>;
  selected: Date;
  todayIso: string;
  onPick: (d: Date) => void;
}) {
  const [month, setMonth] = useState(
    () => new Date(selected.getFullYear(), selected.getMonth(), 1),
  );
  // follow the big calendar when it moves to another month
  const key = `${selected.getFullYear()}-${selected.getMonth()}`;
  const [seen, setSeen] = useState(key);
  if (seen !== key) {
    setSeen(key);
    setMonth(new Date(selected.getFullYear(), selected.getMonth(), 1));
  }

  const start = startOfWeek(month);
  const days = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  const selectedIso = isoOf(selected);

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[14px] font-bold text-text-primary">
          {month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
        </span>
        <span className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}
            className="rounded p-1 text-text-muted hover:bg-[#F7FAFA] hover:text-text-primary"
            title="Previous month"
          >
            <ChevronLeft size={14} />
          </button>
          <button
            type="button"
            onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}
            className="rounded p-1 text-text-muted hover:bg-[#F7FAFA] hover:text-text-primary"
            title="Next month"
          >
            <ChevronRight size={14} />
          </button>
        </span>
      </div>
      <div className="grid grid-cols-7 text-center">
        {WEEKDAYS.map((d) => (
          <span key={d} className="py-1 text-[10px] font-semibold text-text-muted">
            {d[0]}
          </span>
        ))}
        {days.map((d) => {
          const iso = isoOf(d);
          const inMonth = d.getMonth() === month.getMonth();
          const list = byDate.get(iso) ?? [];
          const states = [...new Set(list.map((p) => p.session.state))].slice(0, 3);
          return (
            <button
              key={iso}
              type="button"
              onClick={() => onPick(d)}
              className="flex h-9 flex-col items-center justify-start pt-0.5"
              title={
                list.length ? `${list.length} session${list.length === 1 ? '' : 's'}` : undefined
              }
            >
              <span
                className={cn(
                  'flex size-6 items-center justify-center rounded-full text-[11px]',
                  iso === selectedIso
                    ? 'bg-[#103633] font-bold text-white'
                    : iso === todayIso
                      ? 'font-bold text-[#103633] ring-1 ring-[#103633]'
                      : inMonth
                        ? 'text-text-primary hover:bg-[#EEF5F4]'
                        : 'text-[#CBD5E0]',
                )}
              >
                {d.getDate()}
              </span>
              <span className="mt-0.5 flex h-1.5 items-center gap-0.5">
                {states.map((st) => (
                  <span
                    key={st}
                    className={cn(
                      'size-1.5 rounded-full',
                      st === 'CANCELLED' ? 'bg-[#A0AEC0]' : STATE_STYLE[st].dot,
                    )}
                  />
                ))}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ─── session modal ───────────────────────────────────────────────────────────

const sumCounts = (c: Record<SessionState, number>) =>
  c.UPCOMING + c.ONGOING + c.COMPLETED + c.CANCELLED;
const initials = (name: string) =>
  name
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

export function SessionModal({
  placed,
  club,
  onClose,
  onViewDetail,
}: {
  placed: Placed;
  club?: string;
  onClose: () => void;
  onViewDetail: () => void;
}) {
  const { session: s, event: e } = placed;
  const [tab, setTab] = useState<'info' | 'budget'>('info');
  const members = useClubMembers(e.clubId);
  const nameOf = new Map((members.data ?? []).map((u) => [u.id, u.name]));
  const owner = members.data?.find((u) => u.roleName === 'CLUB_OWNER');
  const style = STATE_STYLE[s.state];
  const total = sumCounts(e.counts);
  const held = e.counts.UPCOMING + e.counts.ONGOING + e.counts.COMPLETED;
  const tabs = [
    { id: 'info' as const, icon: <Info size={14} />, label: 'Info' },
    { id: 'budget' as const, icon: <Wallet size={14} />, label: 'Budget Overview' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[460px] overflow-hidden rounded-xl bg-white shadow-2xl"
        onClick={(ev) => ev.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 pt-4">
          <div className="min-w-0">
            <span className="flex items-center gap-2">
              <span className={cn('size-3 rounded-sm', style.dot)} />
              <Pill tone={style.tone}>{style.label}</Pill>
            </span>
            <h3 className="mt-2 text-[18px] leading-snug font-bold text-text-primary">{e.title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-text-muted hover:text-text-primary"
            title="Close"
          >
            <X size={16} />
          </button>
        </div>

        {/* Tabs */}
        <div className="mt-3 flex gap-5 border-b border-[#EDF2F7] px-5">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                '-mb-px flex items-center gap-1.5 border-b-2 pb-2 text-[13px] font-semibold',
                tab === t.id
                  ? 'border-[#103633] text-[#103633]'
                  : 'border-transparent text-text-muted hover:text-text-primary',
              )}
            >
              {t.icon} {t.label}
            </button>
          ))}
        </div>

        {tab === 'info' ? (
          <div className="flex flex-col gap-4 px-5 py-4 text-[13px]">
            <Row icon={<Clock size={16} />}>
              <p className="font-semibold text-text-primary">
                {parseDay(s.occurrenceDate).toLocaleDateString('en-US', {
                  weekday: 'long',
                  month: 'long',
                  day: 'numeric',
                  year: 'numeric',
                })}{' '}
                · {hhmm(placed.start) ?? '—'} – {hhmm(placed.end) ?? '—'} ICT
              </p>
              <span className="mt-1 inline-block rounded border border-[#E2E8F0] bg-[#F7FAFA] px-2 py-0.5 font-mono text-[11px] text-text-secondary">
                {frequencyLabel(e.frequency, e.recurrenceRule)} · Session {s.sequenceNo} of {total}
              </span>
            </Row>
            {e.location && (
              <Row icon={<MapPin size={16} />}>
                <p className="text-text-primary">{e.location}</p>
              </Row>
            )}
            <Row icon={<Building2 size={16} />}>
              <p className="font-semibold text-text-primary">{club ?? 'Club'}</p>
              <p className="text-[12px] text-text-muted">
                Club Owner: <span className="text-text-secondary">{owner?.name ?? '—'}</span>
              </p>
            </Row>
            <Row icon={<Users size={16} />}>
              <p className="flex items-center justify-between font-semibold text-text-primary">
                Assigned Team
                <span className="text-[12px] font-normal text-text-muted">
                  {e.expectedParticipants} participants expected
                </span>
              </p>
              {e.team.length === 0 ? (
                <p className="mt-1 text-[12px] text-text-muted">Nobody assigned yet</p>
              ) : (
                <ul className="mt-1.5 flex flex-col gap-1.5">
                  {e.team.map((m) => {
                    const name = nameOf.get(m.userId) ?? '…';
                    return (
                      <li key={m.userId} className="flex items-center gap-2 text-[12px]">
                        <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[#103633] text-[10px] font-bold text-white">
                          {initials(name)}
                        </span>
                        <span className="font-medium text-text-primary">{name}</span>
                        <span className="text-text-muted">· {m.responsibility}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Row>
            {s.note && (
              <p className="rounded-md border border-[#E2E8F0] bg-[#F7FAFA] px-3 py-2 text-[12px] text-text-secondary">
                <b>Note:</b> {s.note}
              </p>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-3 px-5 py-4 text-[13px]">
            <div className="grid grid-cols-2 gap-3">
              <Stat label="This session">
                {s.state === 'CANCELLED' ? (
                  <span className="text-text-muted">Not held</span>
                ) : (
                  <Vnd amount={s.budget} />
                )}
              </Stat>
              <Stat label="Items this session">{s.itemCount}</Stat>
              <Stat label="Whole event">
                <Vnd amount={e.budget} />
              </Stat>
              <Stat label="Sessions done">
                {e.counts.COMPLETED}/{held}
              </Stat>
            </div>
            <div>
              <ProgressBar value={held ? (e.counts.COMPLETED / held) * 100 : 0} />
              <p className="mt-1.5 text-[11px] text-text-muted">
                {e.counts.ONGOING} on-going · {e.counts.UPCOMING} upcoming · {e.counts.CANCELLED}{' '}
                cancelled
              </p>
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 border-t border-[#EDF2F7] bg-[#FAFCFC] px-5 py-3">
          <CancelSessionButton session={s} event={e} />
          <button
            type="button"
            onClick={onViewDetail}
            className="flex items-center gap-1.5 rounded-md bg-[#103633] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#164844]"
            title="Open the session page: tasks, agenda and discussion"
          >
            <ClipboardList size={14} /> View Detail
          </button>
        </div>
      </div>
    </div>
  );
}

function Row({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 shrink-0 text-text-muted">{icon}</span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-md border border-[#E2E8F0] px-3 py-2.5">
      <p className="text-[10px] font-bold tracking-wider text-text-muted uppercase">{label}</p>
      <p className="mt-1 text-[15px] font-bold text-text-primary">{children}</p>
    </div>
  );
}
