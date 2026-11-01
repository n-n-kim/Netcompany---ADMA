import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  EventStatusBadge,
  RequestChangeDialog,
  chairmanPlanId,
  mockEvents,
  primaryEventId,
} from '@/features/events';
import { formatVnd } from '@/utils/format';
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  MessageSquareWarning,
  PackageOpen,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';

const annualPurchases = [
  {
    name: 'Tournament venue',
    quantity: 1,
    total: 18_000_000,
    comments: 2,
    status: 'APPROVED' as const,
  },
  {
    name: 'Shuttlecocks box (2000 pcs)',
    quantity: 200,
    total: 8_750_000,
    comments: 1,
    status: 'PENDING_REVIEW' as const,
  },
  {
    name: 'Court lighting system',
    quantity: 16,
    total: 45_000_000,
    comments: 3,
    status: 'CHANGE_REQUESTED' as const,
  },
];

export default function EventApprovalDashboardPage() {
  const [tab, setTab] = useState<'EVENTS' | 'PURCHASES'>('EVENTS');
  const [showApproved, setShowApproved] = useState(true);
  const [changeTarget, setChangeTarget] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const pending = mockEvents.find((event) => event.id === primaryEventId)!;
  const approvedEvents = useMemo(
    () =>
      mockEvents.filter(
        (event) => event.kind === 'ANNUAL' && ['APPROVED', 'SCHEDULED'].includes(event.status),
      ),
    [],
  );

  return (
    <div className="mx-auto flex max-w-[1500px] flex-col gap-5">
      <div className="flex flex-wrap items-center gap-2 text-xs text-text-muted">
        <span>Budget Review</span>
        <span>›</span>
        <span>Approval Queue</span>
        <span>›</span>
        <span className="font-mono font-semibold text-text-primary">{chairmanPlanId}</span>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="size-2.5 rounded-full bg-red-600" />
            <h1 className="text-2xl font-bold tracking-tight text-text-primary">
              Neon Nights Badminton Club
            </h1>
          </div>
          <p className="mt-1 text-sm text-text-muted">Chairman Plan Approval Dashboard · FY 2027</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="destructive"
            onClick={() => setNotice('Plan rejection is staged locally. No API call was made.')}
          >
            <XCircle /> Reject entire plan
          </Button>
          <Button
            variant="outline"
            className="border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
            onClick={() => setChangeTarget('Entire budget plan')}
          >
            <MessageSquareWarning /> Submit all request changes
          </Button>
          <Button
            onClick={() =>
              setNotice(
                'Plan approval is staged locally. Complete the pending event before connecting the API.',
              )
            }
          >
            <ShieldCheck /> Approve entire plan
          </Button>
        </div>
      </div>

      {notice && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800">
          <span>{notice}</span>
          <button className="font-semibold" onClick={() => setNotice(null)}>
            Dismiss
          </button>
        </div>
      )}

      <Card className="rounded-lg py-0">
        <CardContent className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ClipboardCheck className="size-5 text-pine-700" />
              <h2 className="text-base font-semibold">Budget Approval Progress</h2>
            </div>
            <p className="font-mono text-sm font-semibold">9 of 12 items (75%)</p>
          </div>
          <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-slate-200">
            <div className="h-full w-3/4 rounded-full bg-emerald-600" />
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <ProgressItem
              icon={<CalendarDays />}
              label="Events"
              value="8 of 9 approved"
              pending="1 pending review"
            />
            <ProgressItem
              icon={<PackageOpen />}
              label="Annual Purchases"
              value="1 of 3 approved"
              pending="2 pending review"
            />
          </div>
        </CardContent>
      </Card>

      <Card className="gap-0 rounded-lg py-0">
        <div className="flex border-b px-4">
          <DashboardTab
            active={tab === 'EVENTS'}
            icon={<CalendarDays />}
            label="Events"
            count="1 pending"
            onClick={() => setTab('EVENTS')}
          />
          <DashboardTab
            active={tab === 'PURCHASES'}
            icon={<PackageOpen />}
            label="Annual Purchases"
            count="2 pending"
            onClick={() => setTab('PURCHASES')}
          />
        </div>
        {tab === 'EVENTS' ? (
          <CardContent className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-t-lg bg-slate-50 px-4 py-3">
              <p className="text-xs font-semibold tracking-wide text-text-secondary uppercase">
                Events ({approvedEvents.length + 1})
              </p>
              <p className="text-xs text-text-muted">
                Total estimated:{' '}
                <span className="font-mono font-semibold text-text-primary">
                  {formatVnd(
                    mockEvents
                      .filter((event) => event.kind === 'ANNUAL')
                      .reduce((sum, event) => sum + event.estimatedBudget, 0),
                  )}{' '}
                  VND
                </span>
              </p>
            </div>
            <div className="rounded-b-lg border border-amber-200 bg-amber-50/60 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-800 uppercase">
                <AlertTriangle className="size-4" /> Pending action
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-4 border-t border-amber-200 pt-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold text-text-primary">{pending.name}</h3>
                    <EventStatusBadge status={pending.status} />
                  </div>
                  <p className="mt-1 text-xs text-text-muted">
                    {pending.itemCount} budget items · {pending.approvedItems}/{pending.itemCount}{' '}
                    approved · {formatVnd(pending.estimatedBudget)} VND
                  </p>
                </div>
                <Button
                  render={
                    <Link to={`/approval-queue/${chairmanPlanId}/events/${primaryEventId}/info`} />
                  }
                >
                  Review event →
                </Button>
              </div>
            </div>

            <div className="mt-4 overflow-hidden rounded-lg border">
              <button
                onClick={() => setShowApproved((value) => !value)}
                className="flex w-full items-center gap-2 bg-slate-50 px-4 py-3 text-left"
              >
                <CheckCircle2 className="size-4 text-emerald-600" />
                <span className="text-xs font-semibold tracking-wide text-text-secondary uppercase">
                  Approved / scheduled ({approvedEvents.length})
                </span>
                <span className="ml-auto text-text-muted">
                  {showApproved ? (
                    <ChevronUp className="size-4" />
                  ) : (
                    <ChevronDown className="size-4" />
                  )}
                </span>
              </button>
              {showApproved && (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[800px] text-left text-xs">
                    <thead>
                      <tr className="header-row">
                        <th className="px-4 py-2">Event name</th>
                        <th className="px-4 py-2">Items</th>
                        <th className="px-4 py-2 text-right">Estimated budget</th>
                        <th className="px-4 py-2">Status</th>
                        <th className="px-4 py-2 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {approvedEvents.map((event) => (
                        <tr key={event.id} className="border-t">
                          <td className="px-4 py-2.5 font-medium">{event.name}</td>
                          <td className="px-4 py-2.5">{event.itemCount} items</td>
                          <td className="cell-financial px-4 py-2.5">
                            {formatVnd(event.estimatedBudget)} VND
                          </td>
                          <td className="px-4 py-2.5">
                            <EventStatusBadge status={event.status} />
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            <Button
                              size="sm"
                              variant="outline"
                              render={
                                <Link
                                  to={`/approval-queue/${chairmanPlanId}/events/${primaryEventId}/info`}
                                />
                              }
                            >
                              Review event
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </CardContent>
        ) : (
          <CardContent className="p-4">
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full min-w-[850px] text-left text-sm">
                <thead>
                  <tr className="header-row">
                    <th className="px-4 py-3">Budget item</th>
                    <th className="px-4 py-3 text-center">Quantity</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-4 py-3 text-center">Comments</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Chairman action</th>
                  </tr>
                </thead>
                <tbody>
                  {annualPurchases.map((item) => (
                    <tr key={item.name} className="border-t">
                      <td className="px-4 py-3 font-semibold">{item.name}</td>
                      <td className="px-4 py-3 text-center font-mono">{item.quantity}</td>
                      <td className="cell-financial px-4 py-3">{formatVnd(item.total)} VND</td>
                      <td className="px-4 py-3 text-center">{item.comments}</td>
                      <td className="px-4 py-3">
                        <span className="text-xs font-semibold text-text-secondary">
                          {item.status.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setChangeTarget(item.name)}
                        >
                          Request change
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        )}
      </Card>

      <RequestChangeDialog
        open={Boolean(changeTarget)}
        onOpenChange={(open) => !open && setChangeTarget(null)}
        target={changeTarget ?? ''}
        onSubmit={() => setNotice('Change request saved in the UI prototype.')}
      />
    </div>
  );
}

function ProgressItem({
  icon,
  label,
  value,
  pending,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  pending: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-lg border bg-slate-50 px-4 py-3">
      <span className="text-amber-600 [&_svg]:size-4">{icon}</span>
      <p className="font-semibold">{label}</p>
      <span className="ml-auto font-mono text-xs">{value}</span>
      <span className="text-[10px] font-semibold text-red-600">{pending}</span>
    </div>
  );
}

function DashboardTab({
  active,
  icon,
  label,
  count,
  onClick,
}: {
  active: boolean;
  icon: React.ReactNode;
  label: string;
  count: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-2 border-b-2 px-4 py-4 text-sm font-semibold ${active ? 'border-pine-800 text-pine-800' : 'border-transparent text-text-muted hover:text-text-primary'}`}
    >
      <span className="[&_svg]:size-4">{icon}</span>
      {label}
      <span className="rounded bg-red-50 px-1.5 py-0.5 text-[10px] text-red-600">{count}</span>
    </button>
  );
}
