import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { mockEvents, type EventKind, type EventStatus } from '@/features/events';
import { ChevronRight, Filter, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';

type OperationStatus = 'DRAFT' | 'PLANNED' | 'SCHEDULED';

const statusOptions: Array<{ label: string; value: OperationStatus | 'ALL' }> = [
  { label: 'All statuses', value: 'ALL' },
  { label: 'Draft', value: 'DRAFT' },
  { label: 'Planned', value: 'PLANNED' },
  { label: 'Scheduled', value: 'SCHEDULED' },
];

function getOperationStatus(status: EventStatus): OperationStatus {
  if (status === 'DRAFT') return 'DRAFT';
  if (status === 'APPROVED' || status === 'SCHEDULED') return 'SCHEDULED';
  return 'PLANNED';
}

export default function EventListPage() {
  const navigate = useNavigate();
  const [kind, setKind] = useState<EventKind>('ANNUAL');
  const [status, setStatus] = useState<OperationStatus | 'ALL'>('ALL');
  const [search, setSearch] = useState('');

  const filtered = useMemo(
    () =>
      mockEvents.filter((event) => {
        const operationStatus = getOperationStatus(event.status);
        return (
          event.kind === kind &&
          (status === 'ALL' || operationStatus === status) &&
          `${event.name} ${event.location} ${event.ownerName} ${event.clubName}`
            .toLowerCase()
            .includes(search.toLowerCase())
        );
      }),
    [kind, search, status],
  );

  const annualCount = mockEvents.filter((event) => event.kind === 'ANNUAL').length;
  const adHocCount = mockEvents.filter((event) => event.kind === 'AD_HOC').length;

  const openEvent = (planId: string, eventId: string) => {
    navigate(`/approval-queue/${planId}?event=${eventId}`);
  };

  return (
    <div className="mx-auto flex max-w-[1500px] flex-col gap-5">
      <div>
        <p className="text-xs text-text-muted">Event Operation › Events</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-text-primary">Events</h1>
        <p className="mt-1 text-sm text-text-muted">
          Browse the annual and ad hoc events currently registered for FY 2027.
        </p>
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
                placeholder="Search event, location, club or owner"
                className="pl-8"
              />
            </div>
            <div className="relative">
              <Filter className="pointer-events-none absolute top-2 left-2.5 size-4 text-text-muted" />
              <select
                value={status}
                onChange={(event) => setStatus(event.target.value as OperationStatus | 'ALL')}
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
              <table className="w-full min-w-[960px] text-left text-sm">
                <thead>
                  <tr className="header-row">
                    <th className="px-5 py-3 font-semibold">Event</th>
                    <th className="px-4 py-3 font-semibold">Schedule</th>
                    <th className="px-4 py-3 font-semibold">Location</th>
                    <th className="px-4 py-3 font-semibold">Owner</th>
                    <th className="px-4 py-3 text-center font-semibold">Sessions</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 text-right font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((event) => {
                    const operationStatus = getOperationStatus(event.status);
                    return (
                      <tr
                        key={event.id}
                        role="link"
                        tabIndex={0}
                        onClick={() => openEvent(event.planId, event.id)}
                        onKeyDown={(keyboardEvent) => {
                          if (keyboardEvent.key === 'Enter' || keyboardEvent.key === ' ') {
                            keyboardEvent.preventDefault();
                            openEvent(event.planId, event.id);
                          }
                        }}
                        className="cursor-pointer border-b border-border-subtle align-top transition-colors hover:bg-pine-50/50 focus:bg-pine-50/50 focus:outline-none"
                      >
                        <td className="px-5 py-4">
                          <p className="font-semibold text-text-primary">{event.name}</p>
                          <p className="mt-1 max-w-md text-xs text-text-muted">
                            {event.description}
                          </p>
                        </td>
                        <td className="px-4 py-4 text-text-secondary">{event.eventDate}</td>
                        <td className="px-4 py-4 text-text-secondary">{event.location}</td>
                        <td className="px-4 py-4">
                          <p className="font-medium text-text-primary">{event.ownerName}</p>
                          <p className="mt-1 text-xs text-text-muted">{event.clubName}</p>
                        </td>
                        <td className="px-4 py-4 text-center font-mono">{event.sessions}</td>
                        <td className="px-4 py-4">
                          <OperationStatusBadge status={operationStatus} />
                        </td>
                        <td className="px-5 py-4 text-right">
                          <span className="inline-flex items-center gap-1 font-semibold text-pine-800">
                            Open event <ChevronRight className="size-4" />
                          </span>
                        </td>
                      </tr>
                    );
                  })}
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
            <span>Select an event to open its approval workspace</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function OperationStatusBadge({ status }: { status: OperationStatus }) {
  const className =
    status === 'SCHEDULED'
      ? 'border-blue-200 bg-blue-50 text-blue-700'
      : status === 'PLANNED'
        ? 'border-amber-200 bg-amber-50 text-amber-700'
        : 'border-slate-200 bg-slate-50 text-slate-600';

  return (
    <span
      className={`inline-flex rounded border px-2 py-1 text-[10px] font-semibold tracking-wide ${className}`}
    >
      {status === 'SCHEDULED' ? 'Scheduled' : status === 'PLANNED' ? 'Planned' : 'Draft'}
    </span>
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
