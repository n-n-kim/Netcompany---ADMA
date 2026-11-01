import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  EventStatusBadge,
  chairmanPlanId,
  mockEvents,
  type EventKind,
  type EventStatus,
} from '@/features/events';
import { formatVnd } from '@/utils/format';
import { CalendarDays, CheckCircle2, Clock3, Filter, Search, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';

const statusOptions: Array<{ label: string; value: EventStatus | 'ALL' }> = [
  { label: 'All statuses', value: 'ALL' },
  { label: 'Pending review', value: 'PENDING_REVIEW' },
  { label: 'Change requested', value: 'CHANGE_REQUESTED' },
  { label: 'Approved', value: 'APPROVED' },
  { label: 'Scheduled', value: 'SCHEDULED' },
  { label: 'Draft', value: 'DRAFT' },
];

export default function EventListPage() {
  const [kind, setKind] = useState<EventKind>('ANNUAL');
  const [status, setStatus] = useState<EventStatus | 'ALL'>('ALL');
  const [search, setSearch] = useState('');

  const filtered = useMemo(
    () =>
      mockEvents.filter(
        (event) =>
          event.kind === kind &&
          (status === 'ALL' || event.status === status) &&
          `${event.name} ${event.location} ${event.ownerName}`
            .toLowerCase()
            .includes(search.toLowerCase()),
      ),
    [kind, search, status],
  );

  const annualCount = mockEvents.filter((event) => event.kind === 'ANNUAL').length;
  const adHocCount = mockEvents.filter((event) => event.kind === 'AD_HOC').length;
  const pendingCount = mockEvents.filter(
    (event) => event.status === 'PENDING_REVIEW' || event.status === 'CHANGE_REQUESTED',
  ).length;
  const approvedCount = mockEvents.filter(
    (event) => event.status === 'APPROVED' || event.status === 'SCHEDULED',
  ).length;

  return (
    <div className="mx-auto flex max-w-[1500px] flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs text-text-muted">Event Operation › Events</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-text-primary">
            Event Operations
          </h1>
          <p className="mt-1 text-sm text-text-muted">
            Review annual and ad hoc events against the approved club plan.
          </p>
        </div>
        <Button render={<Link to={`/approval-queue/${chairmanPlanId}`} />}>
          <CheckCircle2 /> Open plan approval
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          icon={<CalendarDays />}
          label="Annual events"
          value={annualCount}
          help="Planned recurring and flagship events"
        />
        <SummaryCard
          icon={<Sparkles />}
          label="Ad hoc events"
          value={adHocCount}
          help="Submitted outside the annual schedule"
        />
        <SummaryCard
          icon={<Clock3 />}
          label="Needs attention"
          value={pendingCount}
          help="Pending review or change requested"
          tone="amber"
        />
        <SummaryCard
          icon={<CheckCircle2 />}
          label="Approved / scheduled"
          value={approvedCount}
          help="Ready for operation"
          tone="green"
        />
      </div>

      <Card className="gap-0 rounded-lg py-0">
        <CardHeader className="border-b px-5 py-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-6">
              <TypeTab
                active={kind === 'ANNUAL'}
                label="Annual events"
                count={annualCount}
                onClick={() => setKind('ANNUAL')}
              />
              <TypeTab
                active={kind === 'AD_HOC'}
                label="Ad hoc events"
                count={adHocCount}
                onClick={() => setKind('AD_HOC')}
              />
            </div>
            <p className="py-4 text-xs text-text-muted">FY 2027 · Neon Nights Badminton Club</p>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="flex flex-wrap gap-2 border-b bg-slate-50/70 px-5 py-3">
            <div className="relative min-w-64 flex-1">
              <Search className="absolute top-2 left-2.5 size-4 text-text-muted" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search event, location or owner"
                className="pl-8"
              />
            </div>
            <div className="relative">
              <Filter className="pointer-events-none absolute top-2 left-2.5 size-4 text-text-muted" />
              <select
                value={status}
                onChange={(event) => setStatus(event.target.value as EventStatus | 'ALL')}
                className="h-8 rounded-lg border border-input bg-white pr-8 pl-8 text-xs outline-none focus:border-pine-700"
              >
                {statusOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filtered.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1080px] text-left text-sm">
                <thead>
                  <tr className="header-row">
                    <th className="px-4 py-3 font-semibold">Event</th>
                    <th className="px-4 py-3 font-semibold">Schedule</th>
                    <th className="px-4 py-3 font-semibold">Location</th>
                    <th className="px-4 py-3 text-center font-semibold">Sessions</th>
                    <th className="px-4 py-3 text-center font-semibold">Items approved</th>
                    <th className="px-4 py-3 text-right font-semibold">Estimated budget</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 text-right font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((event) => (
                    <tr
                      key={event.id}
                      className="border-b border-border-subtle align-top transition-colors hover:bg-slate-50/70"
                    >
                      <td className="px-4 py-3">
                        <p className="font-semibold text-text-primary">{event.name}</p>
                        <p className="mt-1 max-w-md text-xs text-text-muted">{event.description}</p>
                      </td>
                      <td className="px-4 py-3 text-text-secondary">{event.eventDate}</td>
                      <td className="px-4 py-3 text-text-secondary">{event.location}</td>
                      <td className="px-4 py-3 text-center font-mono">{event.sessions}</td>
                      <td className="px-4 py-3 text-center">
                        <span className="font-mono font-semibold">
                          {event.approvedItems}/{event.itemCount}
                        </span>
                        <div className="mx-auto mt-1 h-1.5 w-20 overflow-hidden rounded-full bg-slate-200">
                          <div
                            className="h-full bg-emerald-600"
                            style={{ width: `${(event.approvedItems / event.itemCount) * 100}%` }}
                          />
                        </div>
                      </td>
                      <td className="cell-financial px-4 py-3">
                        {formatVnd(event.estimatedBudget)} VND
                      </td>
                      <td className="px-4 py-3">
                        <EventStatusBadge status={event.status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          size="sm"
                          variant={event.status === 'PENDING_REVIEW' ? 'default' : 'outline'}
                          render={<Link to={`/approval-queue/${event.planId}`} />}
                        >
                          {event.status === 'PENDING_REVIEW' ? 'Review plan' : 'View plan'}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="px-5 py-16 text-center text-sm text-text-muted">
              No events match the selected filters.
            </div>
          )}
          <div className="flex items-center justify-between border-t px-5 py-3 text-xs text-text-muted">
            <span>
              {filtered.length} {kind === 'ANNUAL' ? 'annual' : 'ad hoc'} events
            </span>
            <span>UI prototype · mock data</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function SummaryCard({
  icon,
  label,
  value,
  help,
  tone = 'default',
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  help: string;
  tone?: 'default' | 'amber' | 'green';
}) {
  const iconClass =
    tone === 'amber'
      ? 'bg-amber-50 text-amber-700'
      : tone === 'green'
        ? 'bg-emerald-50 text-emerald-700'
        : 'bg-pine-50 text-pine-700';
  return (
    <Card className="gap-3 rounded-lg py-4">
      <CardContent className="flex items-start gap-3 px-4">
        <div
          className={`flex size-9 shrink-0 items-center justify-center rounded-lg [&_svg]:size-4 ${iconClass}`}
        >
          {icon}
        </div>
        <div>
          <p className="text-xs font-semibold tracking-wide text-text-muted uppercase">{label}</p>
          <p className="mt-1 text-2xl font-bold text-text-primary">{value}</p>
          <p className="mt-1 text-xs text-text-muted">{help}</p>
        </div>
      </CardContent>
    </Card>
  );
}

function TypeTab({
  active,
  label,
  count,
  onClick,
}: {
  active: boolean;
  label: string;
  count: number;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`border-b-2 py-4 text-sm font-semibold transition ${active ? 'border-pine-800 text-pine-800' : 'border-transparent text-text-muted hover:text-text-primary'}`}
    >
      {label}{' '}
      <span
        className={`ml-1 rounded px-1.5 py-0.5 text-[10px] ${active ? 'bg-pine-50' : 'bg-slate-100'}`}
      >
        {count}
      </span>
    </button>
  );
}
