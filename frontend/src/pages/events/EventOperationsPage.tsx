import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronsDownUp,
  ChevronsUpDown,
  List,
  MapPin,
  PlayCircle,
  Search,
  Users,
  XCircle,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  OperationCalendar,
  SessionModal,
  type Placed,
} from '@/features/event-operation/OperationCalendar';
import { useRole } from '@/features/auth';
import { useCurrentFiscalYears, useFiscalYears } from '@/features/fiscal-year';
import {
  Breadcrumbs,
  Card,
  EmptyBlock,
  ErrorBlock,
  LoadingBlock,
  PaginationBar,
  Pill,
  ProgressBar,
  Vnd,
  type PillTone,
} from '@/components/common/kit';
import { frequencyLabel } from '@/features/budget-planning/utils/buildSetupPlan';
import {
  useClubMembers,
  useEventOperations,
  useOperationClubs,
  type OperationEvent,
  type OperationSession,
  type SessionState,
} from '@/features/event-operation/api';

// ─── helpers ──────────────────────────────────────────────────────────────────

const STATES: Record<
  SessionState,
  { label: string; tone: PillTone; icon: React.ReactNode; tile: string }
> = {
  UPCOMING: {
    label: 'Upcoming',
    tone: 'blue',
    icon: <CalendarClock size={15} />,
    tile: 'text-[#2B6CB0]',
  },
  ONGOING: {
    label: 'On-going',
    tone: 'amber',
    icon: <PlayCircle size={15} />,
    tile: 'text-[#C05621]',
  },
  COMPLETED: {
    label: 'Completed',
    tone: 'green',
    icon: <CheckCircle2 size={15} />,
    tile: 'text-[#276749]',
  },
  CANCELLED: {
    label: 'Cancelled',
    tone: 'gray',
    icon: <XCircle size={15} />,
    tile: 'text-[#4A5568]',
  },
};
const PAGE_SIZE = 10;
/** Chairman / FC: the list is paged by club, so every club shows up (not 10 events of the first club). */
const CLUBS_PER_PAGE = 5;
const STATE_ORDER: SessionState[] = ['UPCOMING', 'ONGOING', 'COMPLETED', 'CANCELLED'];

const parseDay = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const fmtDate = (iso: string | null) =>
  iso
    ? parseDay(iso).toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : '—';
const fmtShort = (iso: string) =>
  parseDay(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const hhmm = (t: string | null) => (t ? t.slice(0, 5) : '—');
const sumCounts = (c: Record<SessionState, number>) =>
  c.UPCOMING + c.ONGOING + c.COMPLETED + c.CANCELLED;

/** One-word state of an event from its sessions. */
function eventProgress(c: Record<SessionState, number>): { label: string; tone: PillTone } {
  if (c.ONGOING) return { label: 'On-going now', tone: 'amber' };
  const held = c.UPCOMING + c.COMPLETED;
  if (held === 0) return { label: c.CANCELLED ? 'Cancelled' : 'No sessions', tone: 'gray' };
  if (c.UPCOMING === 0) return { label: 'Finished', tone: 'green' };
  if (c.COMPLETED > 0) return { label: 'In progress', tone: 'blue' };
  return { label: 'Not started', tone: 'gray' };
}

// Expand | Event | Schedule | Progress | Next session | Status | Budget
const EVENT_GRID =
  'grid-cols-[28px_minmax(200px,2fr)_minmax(160px,1.4fr)_minmax(130px,1fr)_minmax(130px,1fr)_minmax(120px,0.9fr)_minmax(120px,0.9fr)]';
// Time | Code | Session | (Club) | Location | Team | Progress | Status | Action
const SESSION_GRID_CLUB =
  'grid-cols-[150px_84px_minmax(180px,2fr)_minmax(120px,1fr)_minmax(150px,1.3fr)_96px_110px_130px_96px]';
const SESSION_GRID =
  'grid-cols-[150px_84px_minmax(180px,2fr)_minmax(150px,1.3fr)_96px_110px_130px_96px]';

/** Short code of an event from its title, e.g. "Friday Game Night" → "FGN". */
const eventCode = (title: string) =>
  title
    .split(/\s+/)
    .filter((w) => /^[A-Za-z]/.test(w))
    .map((w) => w[0])
    .slice(0, 3)
    .join('')
    .toUpperCase();
const initials = (name: string) =>
  name
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

const BADGE: Record<SessionState, string> = {
  UPCOMING: 'border-[#90CDF4] bg-[#EBF8FF] text-[#2B6CB0]',
  ONGOING: 'border-[#F6AD55] bg-[#FFFAF0] text-[#C05621]',
  COMPLETED: 'border-[#9AE6B4] bg-[#F0FFF4] text-[#276749]',
  CANCELLED: 'border-[#CBD5E0] bg-[#F7FAFC] text-[#718096]',
};

// ─── page ─────────────────────────────────────────────────────────────────────

export default function EventOperationsPage() {
  const { isReviewer } = useRole();

  const [clubId, setClubId] = useState('');
  const [state, setState] = useState<SessionState | ''>('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');

  const [mode, setMode] = useState<'list' | 'calendar'>('list');
  const [quick, setQuick] = useState<Placed | null>(null);
  const navigate = useNavigate();
  // One fiscal year at a time, the operating one by default.
  const years = useFiscalYears();
  const current = useCurrentFiscalYears();
  const [pickedYear, setPickedYear] = useState('');
  const fiscalYearId = pickedYear || current.data?.operating?.id || '';
  // Club members: events paged on the server. Chairman / FC: every event of the year, paged by club here.
  // The calendar needs every session.
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [clubId, state, from, to, search, fiscalYearId]);
  const board = useEventOperations({
    fiscalYearId: fiscalYearId || undefined,
    clubId: isReviewer ? clubId || undefined : undefined,
    state: state || undefined,
    from,
    to,
    search,
    // Chairman / FC: a page = CLUBS_PER_PAGE clubs with all their events (paged on the server)
    ...(mode === 'list' ? (isReviewer ? { page, limit: CLUBS_PER_PAGE, pageBy: 'club' as const } : { page, limit: PAGE_SIZE }) : {}),
  });
  const clubs = useOperationClubs(true); // names for the session card too
  const clubName = useMemo(
    () => new Map((clubs.data ?? []).map((c) => [c.id, c.name])),
    [clubs.data],
  );

  const data = board.data;
  const view = useMemo(() => {
    const sessions = (data?.sessions ?? []).filter((s) => !state || s.state === state);
    const byEvent = new Map<string, OperationSession[]>();
    for (const s of sessions) byEvent.set(s.eventId, [...(byEvent.get(s.eventId) ?? []), s]);
    const events = (data?.events ?? []).filter((e) => !state || byEvent.has(e.id));
    const byClub = new Map<string, OperationEvent[]>();
    for (const e of events) byClub.set(e.clubId, [...(byClub.get(e.clubId) ?? []), e]);
    return { sessions, byEvent, events, byClub };
  }, [data, state]);

  const [openClubs, setOpenClubs] = useState<Set<string>>(new Set());
  const [openEvents, setOpenEvents] = useState<Set<string>>(new Set());
  const toggle = (set: Set<string>, id: string) => {
    const next = new Set(set);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  };
  const expandAll = () => {
    setOpenClubs(new Set(view.byClub.keys()));
    setOpenEvents(new Set(view.events.map((e) => e.id)));
  };
  const collapseAll = () => {
    setOpenClubs(new Set());
    setOpenEvents(new Set());
  };

  const filtered = Boolean(clubId || state || from || to || search);
  const clearFilters = () => {
    setClubId('');
    setState('');
    setFrom('');
    setTo('');
    setSearchInput('');
    setSearch('');
  };

  const clubIds = [...view.byClub.keys()].sort((a, b) =>
    (clubName.get(a) ?? '').localeCompare(clubName.get(b) ?? ''),
  );
  const pagination = data?.pagination;
  const eventCount = (isReviewer ? data?.eventCount : data?.pagination.total) ?? 0;
  const clubCount = isReviewer ? (data?.pagination.total ?? 0) : 0;

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <Breadcrumbs items={[{ label: 'Event Operation' }, { label: 'Events' }]} />
          <h1 className="mt-2 text-[24px] font-bold text-text-primary">Events &amp; Sessions</h1>
        </div>
        <div className="flex rounded-md border border-[#E2E8F0] bg-white p-1">
          {(
            [
              ['list', <List size={13} />, 'List'],
              ['calendar', <CalendarDays size={13} />, 'Calendar'],
            ] as const
          ).map(([m, icon, label]) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={cn(
                'flex items-center gap-1.5 rounded px-3 py-1.5 text-[12px] font-semibold',
                mode === m ? 'bg-[#103633] text-white' : 'text-text-secondary hover:text-[#103633]',
              )}
            >
              {icon} {label}
            </button>
          ))}
        </div>
      </div>

      {/* Filters */}
      <Card className="flex flex-col gap-3 p-4">
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            setSearch(searchInput.trim());
          }}
        >
          <div className="relative flex-1">
            <Search
              size={15}
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-text-muted"
            />
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={
                isReviewer ? 'Search by event title or club name' : 'Search by event title'
              }
              className="h-9 w-full rounded-md border border-[#CBD5E0] pr-3 pl-9 text-[13px] focus:border-[#103633] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="flex h-9 items-center gap-1.5 rounded-md bg-[#103633] px-4 text-[13px] font-semibold text-white hover:bg-[#164844]"
          >
            <Search size={14} /> Search
          </button>
        </form>

        <div
          className={cn(
            'grid items-end gap-3',
            isReviewer ? 'grid-cols-[0.6fr_1fr_1fr_1.4fr_auto]' : 'grid-cols-[0.6fr_1fr_1.4fr_auto]',
          )}
        >
          <Field label="Fiscal year">
            <select value={fiscalYearId} onChange={(e) => setPickedYear(e.target.value)} className={selectClass}>
              {(years.data ?? []).map((y) => (
                <option key={y.id} value={y.id}>
                  FY{y.year}
                </option>
              ))}
            </select>
          </Field>
          {isReviewer && (
            <Field label="Club">
              <select
                value={clubId}
                onChange={(e) => setClubId(e.target.value)}
                className={selectClass}
              >
                <option value="">All clubs</option>
                {(clubs.data ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field label="Session status">
            <select
              value={state}
              onChange={(e) => setState(e.target.value as SessionState | '')}
              className={selectClass}
            >
              <option value="">All statuses</option>
              {STATE_ORDER.map((s) => (
                <option key={s} value={s}>
                  {STATES[s].label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Date range">
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={from}
                max={to || undefined}
                onChange={(e) => setFrom(e.target.value)}
                className={selectClass}
              />
              <span className="text-[12px] text-text-muted">to</span>
              <input
                type="date"
                value={to}
                min={from || undefined}
                onChange={(e) => setTo(e.target.value)}
                className={selectClass}
              />
            </div>
          </Field>
          <button
            type="button"
            onClick={clearFilters}
            disabled={!filtered}
            className="h-9 px-2 text-[12px] font-semibold text-[#103633] hover:underline disabled:cursor-not-allowed disabled:text-text-muted disabled:no-underline disabled:opacity-50"
          >
            Clear filters
          </button>
        </div>
      </Card>

      {mode === 'calendar' && (
        <Card className="overflow-hidden">
          {board.isLoading ? (
            <LoadingBlock label="Loading sessions…" />
          ) : board.isError ? (
            <ErrorBlock message="Sessions could not be loaded." onRetry={() => board.refetch()} />
          ) : (
            <OperationCalendar
              events={view.events}
              sessions={view.sessions}
              clubName={clubName}
              showClub={isReviewer}
              onViewDetail={(_e, s) => navigate(`/events/sessions/${s.id}`)}
            />
          )}
        </Card>
      )}

      {/* List */}
      {mode === 'list' && (
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-[#EDF2F7] px-5 py-3">
            <p className="text-[13px] text-text-muted">
              <b className="text-text-primary">{eventCount}</b> event
              {eventCount === 1 ? '' : 's'}
              {isReviewer && clubCount > 0 && (
                <>
                  {' '}
                  · <b className="text-text-primary">{clubCount}</b> club{clubCount === 1 ? '' : 's'}
                </>
              )}
              {board.isFetching && !board.isLoading && (
                <span className="ml-2 text-[11px]">Updating…</span>
              )}
            </p>
            <div className="flex items-center gap-1.5">
              <SmallButton onClick={expandAll}>
                <ChevronsUpDown size={12} /> Expand all
              </SmallButton>
              <SmallButton onClick={collapseAll}>
                <ChevronsDownUp size={12} /> Collapse all
              </SmallButton>
            </div>
          </div>

          {board.isLoading ? (
            <LoadingBlock label="Loading events…" />
          ) : board.isError ? (
            <ErrorBlock message="Events could not be loaded." onRetry={() => board.refetch()} />
          ) : view.events.length === 0 ? (
            <EmptyBlock
              title={filtered ? 'No events match these filters' : 'No events to run yet'}
              hint={
                filtered
                  ? 'Change or clear the filters.'
                  : 'Events show up here once their sessions are scheduled (the fiscal year started).'
              }
            />
          ) : (
            <>
              {!isReviewer && <EventHeader indent={false} />}
              {isReviewer
                ? clubIds.map((id) => {
                    const events = view.byClub.get(id)!;
                    const open = openClubs.has(id);
                    return (
                      <div key={id} className="border-b border-[#EDF2F7] last:border-b-0">
                        <ClubRow
                          name={clubName.get(id) ?? 'Club'}
                          events={events}
                          sessions={events.flatMap((e) => view.byEvent.get(e.id) ?? [])}
                          open={open}
                          onToggle={() => setOpenClubs(toggle(openClubs, id))}
                        />
                        {open && <EventHeader indent />}
                        {open &&
                          events.map((e) => (
                            <EventBlock
                              key={e.id}
                              event={e}
                              club={clubName.get(e.clubId) ?? 'Club'}
                              onQuickView={setQuick}
                              sessions={view.byEvent.get(e.id) ?? []}
                              open={openEvents.has(e.id)}
                              onToggle={() => setOpenEvents(toggle(openEvents, e.id))}
                              indent
                            />
                          ))}
                      </div>
                    );
                  })
                : view.events.map((e) => (
                    <EventBlock
                      key={e.id}
                      event={e}
                      onQuickView={setQuick}
                      sessions={view.byEvent.get(e.id) ?? []}
                      open={openEvents.has(e.id)}
                      onToggle={() => setOpenEvents(toggle(openEvents, e.id))}
                    />
                  ))}
            </>
          )}
          {pagination && <PaginationBar pagination={pagination} noun={isReviewer ? 'clubs' : 'events'} onPageChange={setPage} />}
        </Card>
      )}

      {quick && (
        <SessionModal
          placed={{ ...quick, session: data?.sessions.find((x) => x.id === quick.session.id) ?? quick.session }}
          club={clubName.get(quick.event.clubId)}
          onClose={() => setQuick(null)}
          onViewDetail={() => navigate(`/events/sessions/${quick.session.id}`)}
        />
      )}
    </div>
  );
}

// ─── pieces ───────────────────────────────────────────────────────────────────

const selectClass =
  'h-9 w-full rounded-md border border-[#CBD5E0] bg-white px-3 text-[13px] focus:border-[#103633] focus:outline-none';

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[10px] font-bold tracking-wider text-text-muted uppercase">
        {label}
      </span>
      {children}
    </label>
  );
}

function SmallButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-7 items-center gap-1 rounded border border-[#E2E8F0] bg-white px-2.5 text-[11px] font-semibold text-text-secondary hover:border-[#103633] hover:text-[#103633]"
    >
      {children}
    </button>
  );
}

function EventHeader({ indent }: { indent: boolean }) {
  return (
    <div
      className={cn(
        `grid ${EVENT_GRID} gap-3 border-t border-[#EDF2F7] bg-[#F7FAFA] py-2.5 pr-5 text-[10px] font-bold tracking-wider text-text-muted uppercase`,
        indent ? 'pl-10' : 'pl-5',
      )}
    >
      <span />
      <span>Event</span>
      <span>Schedule</span>
      <span>Progress</span>
      <span>Next session</span>
      <span>Status</span>
      <span className="text-right">Budget</span>
    </div>
  );
}

/** Chairman view: one row per club, opens on its events. */
function ClubRow({
  name,
  events,
  sessions,
  open,
  onToggle,
}: {
  name: string;
  events: OperationEvent[];
  sessions: OperationSession[];
  open: boolean;
  onToggle: () => void;
}) {
  const ongoing = events.reduce((n, e) => n + e.counts.ONGOING, 0);
  const upcoming = events.reduce((n, e) => n + e.counts.UPCOMING, 0);
  const completed = events.reduce((n, e) => n + e.counts.COMPLETED, 0);
  const held = events.reduce(
    (n, e) => n + e.counts.COMPLETED + e.counts.UPCOMING + e.counts.ONGOING,
    0,
  );
  const budget = events.reduce((n, e) => n + e.budget, 0);
  return (
    <button
      type="button"
      onClick={onToggle}
      className={cn(
        'flex w-full items-center gap-3 px-5 py-3.5 text-left transition-colors hover:bg-[#F7FAFA]',
        open && 'bg-[#EEF5F4]',
      )}
    >
      <ChevronDown
        size={16}
        className={cn('shrink-0 text-text-muted transition-transform', !open && '-rotate-90')}
      />
      <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-[#103633] text-[12px] font-bold text-white">
        {name.slice(0, 2).toUpperCase()}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-bold text-text-primary">{name}</span>
        <span className="block text-[12px] text-text-muted">
          {events.length} event{events.length === 1 ? '' : 's'} · {sessions.length} session
          {sessions.length === 1 ? '' : 's'} listed
        </span>
      </span>
      <span className="hidden w-44 flex-col gap-1 md:flex">
        <span className="text-[11px] text-text-muted">
          <b className="text-text-primary tabular-nums">{completed}</b>/{held} sessions done
        </span>
        <ProgressBar value={held ? (completed / held) * 100 : 0} />
      </span>
      <span className="w-32 text-right">
        {ongoing > 0 ? (
          <Pill tone="amber">{ongoing} on-going</Pill>
        ) : upcoming > 0 ? (
          <Pill tone="blue">{upcoming} upcoming</Pill>
        ) : (
          <Pill tone="green">All done</Pill>
        )}
      </span>
      <span className="w-36 text-right text-[13px] font-bold text-text-primary">
        <Vnd amount={budget} />
      </span>
    </button>
  );
}

function EventBlock({
  event,
  club,
  sessions,
  open,
  onToggle,
  onQuickView,
  indent,
}: {
  event: OperationEvent;
  club?: string;
  onQuickView: (p: Placed) => void;
  sessions: OperationSession[];
  open: boolean;
  onToggle: () => void;
  indent?: boolean;
}) {
  const c = event.counts;
  const held = c.UPCOMING + c.ONGOING + c.COMPLETED;
  const progress = eventProgress(c);
  return (
    <div
      id={`op-event-${event.id}`}
      className={cn('scroll-mt-4 border-t border-[#EDF2F7]', indent && 'bg-[#FCFDFD]')}
    >
      <div
        onClick={onToggle}
        className={cn(
          `grid ${EVENT_GRID} cursor-pointer items-center gap-3 py-3 pr-5 transition-colors hover:bg-[#F7FAFA]`,
          indent ? 'pl-10' : 'pl-5',
          open && 'bg-[#F3F8F7]',
        )}
      >
        <ChevronDown
          size={15}
          className={cn('text-text-muted transition-transform', !open && '-rotate-90')}
        />
        <div className="min-w-0">
          <p className="text-[14px] leading-snug font-semibold break-words text-text-primary">
            {event.title}
            {event.adhocRequestId && (
              <span className="ml-2 rounded border border-[#D6BCFA] bg-[#FAF5FF] px-1.5 py-0.5 align-middle text-[10px] font-bold tracking-wider text-[#6B46C1] uppercase">
                Ad-hoc
              </span>
            )}
          </p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-text-muted">
            {event.location && (
              <span className="flex items-center gap-1">
                <MapPin size={11} /> {event.location}
              </span>
            )}
            <span className="flex items-center gap-1">
              <Users size={11} /> {event.expectedParticipants} participants · {event.assigneeCount}{' '}
              in team
            </span>
          </p>
        </div>
        <div className="text-[12px]">
          <p className="text-text-secondary">
            {frequencyLabel(event.frequency, event.recurrenceRule)}
          </p>
          <p className="text-[11px] text-text-muted">
            {fmtShort(event.startDate)}
            {event.endDate !== event.startDate && ` – ${fmtShort(event.endDate)}`}
          </p>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-[11px] text-text-muted">
            <b className="text-text-primary tabular-nums">{c.COMPLETED}</b>/{held} done
            {c.CANCELLED > 0 && ` · ${c.CANCELLED} cancelled`}
          </span>
          <ProgressBar value={held ? (c.COMPLETED / held) * 100 : 0} />
        </div>
        <span className="text-[12px] text-text-secondary">{fmtDate(event.nextSessionDate)}</span>
        <span>
          <Pill tone={progress.tone}>{progress.label}</Pill>
        </span>
        <span className="text-right text-[13px] font-semibold text-text-primary">
          <Vnd amount={event.budget} />
        </span>
      </div>

      {open && (
        <SessionList
          event={event}
          club={club}
          sessions={sessions}
          total={sumCounts(c)}
          indent={indent}
          onQuickView={(s) =>
            onQuickView({
              session: s,
              event,
              start: s.startTime ?? event.startTime,
              end: s.endTime ?? event.endTime,
            })
          }
        />
      )}
    </div>
  );
}

/** Sessions of one event, grouped by month. */
function SessionList({
  event,
  club,
  sessions,
  total,
  indent,
  onQuickView,
}: {
  event: OperationEvent;
  club?: string;
  onQuickView: (s: OperationSession) => void;
  sessions: OperationSession[];
  total: number;
  indent?: boolean;
}) {
  const months = useMemo(() => {
    const map = new Map<string, OperationSession[]>();
    for (const s of sessions) {
      const key = s.occurrenceDate.slice(0, 7);
      map.set(key, [...(map.get(key) ?? []), s]);
    }
    return [...map.entries()];
  }, [sessions]);

  const members = useClubMembers(event.clubId);
  const nameOf = new Map((members.data ?? []).map((u) => [u.id, u.name]));
  const grid = club ? SESSION_GRID_CLUB : SESSION_GRID;
  const code = eventCode(event.title);
  const team = event.team.map((m) => ({ ...m, name: nameOf.get(m.userId) ?? '' }));

  return (
    <div className={cn('pt-1 pr-5 pb-4', indent ? 'pl-[76px]' : 'pl-[52px]')}>
      <div className="overflow-x-auto rounded-md border border-[#E2E8F0] bg-white">
        <div
          className={`grid ${grid} min-w-[1000px] gap-3 bg-[#F7FAFA] px-4 py-2 text-[10px] font-bold tracking-wider text-text-muted uppercase`}
        >
          <span>Date &amp; time</span>
          <span>Code</span>
          <span>Session</span>
          {club && <span>Club</span>}
          <span>Location</span>
          <span>Team</span>
          <span>Progress</span>
          <span>Status</span>
          <span />
        </div>
        {sessions.length === 0 ? (
          <p className="px-4 py-4 text-[12px] text-text-muted">
            No session matches the filters ({total} in total).
          </p>
        ) : (
          months.map(([month, list]) => (
            <div key={month}>
              <div className="flex items-center justify-between border-y border-[#E2EEEC] bg-[#EEF5F4] px-4 py-1.5 text-[11px] font-bold tracking-wider text-[#103633] uppercase">
                <span>
                  {parseDay(`${month}-01`).toLocaleDateString('en-US', {
                    month: 'long',
                    year: 'numeric',
                  })}
                </span>
                <span className="font-medium tracking-normal text-[#4A5568] normal-case">
                  {list.length} session{list.length === 1 ? '' : 's'}
                </span>
              </div>
              <div className="py-1">
                {list.map((s) => {
                  // a session without its own time uses the event time
                  const start = s.startTime ?? event.startTime;
                  const end = s.endTime ?? event.endTime;
                  const cancelled = s.state === 'CANCELLED';
                  return (
                    <div
                      key={s.id}
                      className={`grid ${grid} min-w-[1000px] items-center gap-3 border-b border-[#F1F5F4] py-2.5 pr-4 pl-4 text-[12px] last:border-b-0 hover:bg-[#F7FAFA]`}
                    >
                      <span className="flex flex-col">
                        <span
                          className={cn('text-[11px] text-text-muted', cancelled && 'line-through')}
                        >
                          {fmtDate(s.occurrenceDate)}
                        </span>
                        <span className="font-mono text-[12px] font-semibold text-text-primary tabular-nums">
                          {hhmm(start)} – {hhmm(end)}{' '}
                          <span className="text-[10px] font-normal text-text-muted">ICT</span>
                        </span>
                      </span>
                      <span>
                        <span className="rounded bg-[#103633] px-1.5 py-0.5 font-mono text-[11px] font-bold text-white">
                          #{code}-{s.sequenceNo}
                        </span>
                      </span>
                      <span className="min-w-0">
                        <span
                          className={cn(
                            'block truncate text-[13px] font-semibold text-text-primary',
                            cancelled && 'text-text-muted line-through',
                          )}
                          title={event.title}
                        >
                          {event.title} #{s.sequenceNo}
                        </span>
                        {s.note && (
                          <span
                            className="block truncate text-[11px] text-text-muted"
                            title={s.note}
                          >
                            {s.note}
                          </span>
                        )}
                      </span>
                      {club && (
                        <span className="flex min-w-0 items-center gap-1.5 text-text-secondary">
                          <span className="size-2 shrink-0 rounded-full bg-[#103633]" />
                          <span className="truncate">{club}</span>
                        </span>
                      )}
                      <span
                        className="truncate text-text-secondary"
                        title={event.location ?? undefined}
                      >
                        {event.location ?? '—'}
                      </span>
                      <span className="flex items-center">
                        {team.length === 0 ? (
                          <span className="text-text-muted">—</span>
                        ) : (
                          <>
                            {team.slice(0, 3).map((m, i) => (
                              <span
                                key={m.userId}
                                title={`${m.name || 'Member'} · ${m.responsibility}`}
                                className={cn(
                                  'flex size-7 items-center justify-center rounded-full border-2 border-white bg-[#103633] text-[10px] font-bold text-white',
                                  i > 0 && '-ml-2',
                                )}
                              >
                                {m.name ? initials(m.name) : '…'}
                              </span>
                            ))}
                            {team.length > 3 && (
                              <span className="-ml-2 flex size-7 items-center justify-center rounded-full border-2 border-white bg-[#CBD5E0] text-[10px] font-bold text-text-secondary">
                                +{team.length - 3}
                              </span>
                            )}
                          </>
                        )}
                      </span>
                      <span
                        className="flex items-center gap-2"
                        title={`Session ${s.sequenceNo} of ${total}`}
                      >
                        <span className="flex-1">
                          <ProgressBar value={total ? (s.sequenceNo / total) * 100 : 0} />
                        </span>
                        <span className="text-[11px] text-text-secondary tabular-nums">
                          {s.sequenceNo}/{total}
                        </span>
                      </span>
                      <span>
                        <span
                          className={cn(
                            'inline-block rounded border px-2 py-0.5 text-[10px] font-bold tracking-wider whitespace-nowrap uppercase',
                            BADGE[s.state],
                          )}
                        >
                          {STATES[s.state].label}
                        </span>
                      </span>
                      <span className="text-right">
                        <button
                          type="button"
                          onClick={() => onQuickView(s)}
                          className="rounded-md border border-[#CBD5E0] bg-white px-3 py-1.5 text-[12px] font-semibold text-text-primary hover:border-[#103633] hover:text-[#103633]"
                        >
                          Quick View
                        </button>
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
