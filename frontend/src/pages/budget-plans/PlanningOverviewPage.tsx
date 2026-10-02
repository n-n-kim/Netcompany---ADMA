import { Link } from 'react-router';
import {
  ArrowRight,
  CalendarRange,
  CircleDollarSign,
  FilePlus2,
  Layers3,
} from 'lucide-react';
import { BudgetPlanStatusBadge } from '@/features/budget-plan/components/BudgetPlanStatusBadge';
import { useBudgetPlans } from '@/features/budget-plan';
import { formatDate, formatVnd } from '@/features/budget-plan/utils';

export default function PlanningOverviewPage() {
  const { data: plans = [], isLoading, error } = useBudgetPlans();
  const drafts = plans.filter((plan) =>
    ['DRAFT', 'CHANGES_REQUESTED'].includes(plan.status),
  );
  const submitted = plans.filter((plan) => plan.status === 'SUBMITTED');
  const total = plans.reduce(
    (sum, plan) => sum + Number(plan.totalPlannedAmount),
    0,
  );

  return (
    <div className="mx-auto max-w-[1320px] space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-pine-700">Budget Planning / Plan overview</p>
          <h1 className="mt-1 text-headline-lg">Budget planning</h1>
          <p className="mt-1 text-sm text-text-muted">
            Build annual or ad-hoc club plans and follow their approval status.
          </p>
        </div>
        <Link
          to="/planning/new"
          className="inline-flex h-10 items-center gap-2 rounded-md bg-pine-800 px-4 text-sm font-semibold text-white no-underline hover:bg-pine-700"
        >
          <FilePlus2 size={17} /> Create budget plan
        </Link>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <Metric icon={<Layers3 size={18} />} label="Active plans" value={String(plans.length)} />
        <Metric icon={<CalendarRange size={18} />} label="Awaiting review" value={String(submitted.length)} />
        <Metric icon={<CircleDollarSign size={18} />} label="Planned value" value={formatVnd(total)} mono />
      </div>

      {drafts.length > 0 && (
        <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <strong>{drafts.length} draft plan{drafts.length > 1 ? 's' : ''}</strong> still need review before submission.
        </div>
      )}

      <section className="overflow-hidden rounded-md border border-border-default bg-white shadow-card">
        <div className="flex items-center justify-between border-b border-border-default px-5 py-4">
          <div>
            <h2 className="text-headline-sm">Club budget plans</h2>
            <p className="text-xs text-text-muted">One plan per club and fiscal year</p>
          </div>
          <span className="text-code-data text-text-muted">{plans.length} plans</span>
        </div>

        {isLoading ? (
          <div className="p-10 text-center text-sm text-text-muted">Loading budget plans…</div>
        ) : error ? (
          <div className="m-5 rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            Could not load budget plans. Make sure the backend is running and you are signed in.
          </div>
        ) : plans.length === 0 ? (
          <div className="flex flex-col items-center px-5 py-16 text-center">
            <div className="mb-3 flex size-11 items-center justify-center rounded-md bg-pine-50 text-pine-800">
              <FilePlus2 size={21} />
            </div>
            <h3 className="font-semibold">No budget plan yet</h3>
            <p className="mt-1 max-w-md text-sm text-text-muted">
              Start with plan information, add an event or club usage group, then submit it to the Chairman.
            </p>
            <Link to="/planning/new" className="mt-4 text-sm font-semibold text-pine-700">
              Create the first plan
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-[0.05em] text-text-muted">
                <tr>
                  <th className="px-5 py-3 font-bold">Budget plan</th>
                  <th className="px-4 py-3 font-bold">Period</th>
                  <th className="px-4 py-3 font-bold">Structure</th>
                  <th className="px-4 py-3 text-right font-bold">Plan total</th>
                  <th className="px-4 py-3 font-bold">Status</th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody>
                {plans.map((plan) => (
                  <tr key={plan.id} className="border-t border-border-subtle hover:bg-slate-50/70">
                    <td className="px-5 py-4">
                      <p className="font-semibold text-text-primary">{plan.title}</p>
                      <p className="mt-0.5 text-xs text-text-muted">
                        {plan.clubName ?? 'Club plan'} · {plan.planType === 'ANNUAL' ? 'Annual' : 'Ad-hoc'}
                      </p>
                    </td>
                    <td className="px-4 py-4 text-code-data text-text-secondary">
                      {formatDate(plan.startDate)} – {formatDate(plan.endDate)}
                    </td>
                    <td className="px-4 py-4 text-text-secondary">
                      {plan.groupCount} groups · {plan.itemCount} items
                    </td>
                    <td className="px-4 py-4 text-right text-financial-md">
                      {formatVnd(plan.totalPlannedAmount)}
                    </td>
                    <td className="px-4 py-4"><BudgetPlanStatusBadge status={plan.status} /></td>
                    <td className="px-5 py-4 text-right">
                      <Link
                        to={`/planning/${plan.id}`}
                        className="inline-flex items-center gap-1 text-sm font-semibold text-pine-700 no-underline hover:underline"
                      >
                        View <ArrowRight size={14} />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function Metric({
  icon,
  label,
  value,
  mono = false,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="rounded-md border border-border-default bg-white p-4 shadow-card">
      <div className="flex items-center gap-2 text-text-muted">{icon}<span className="text-xs font-semibold uppercase tracking-[0.05em]">{label}</span></div>
      <p className={`mt-3 text-xl font-semibold ${mono ? 'font-mono tabular-nums' : ''}`}>{value}</p>
    </div>
  );
}
