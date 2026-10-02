import { Link, useNavigate, useParams } from 'react-router';
import {
  ArrowLeft,
  CalendarRange,
  CheckCircle2,
  CircleDollarSign,
  Edit3,
  Send,
} from 'lucide-react';
import { toast } from 'sonner';
import { BudgetPlanStatusBadge } from '@/features/budget-plan/components/BudgetPlanStatusBadge';
import { useBudgetPlan, useSubmitBudgetPlan } from '@/features/budget-plan';
import { extractApiError, formatDate, formatVnd } from '@/features/budget-plan/utils';

export default function BudgetPlanDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { data: plan, isLoading, error } = useBudgetPlan(id);
  const submitMutation = useSubmitBudgetPlan();

  if (isLoading) return <div className="p-10 text-center text-text-muted">Loading budget plan…</div>;
  if (error || !plan) return <div className="rounded-md border border-red-200 bg-red-50 p-5 text-red-700">Budget plan could not be loaded.</div>;

  const editable = ['DRAFT', 'CHANGES_REQUESTED'].includes(plan.status);
  const eventTotal = plan.groups.filter((group) => group.type === 'EVENT').reduce((sum, group) => sum + Number(group.subtotal), 0);
  const usageTotal = plan.groups.filter((group) => group.type === 'CLUB_USAGE').reduce((sum, group) => sum + Number(group.subtotal), 0);
  const checklist = [
    ['Plan information complete', Boolean(plan.title && plan.fiscalYearId)],
    ['At least one group exists', plan.groupCount > 0],
    ['At least one valid budget item exists', plan.itemCount > 0],
    ['All amounts are positive', Number(plan.totalPlannedAmount) > 0],
    ['Categories are assigned', plan.groups.every((group) => group.items.every((item) => Boolean(item.category)))],
  ] as const;
  const ready = checklist.every(([, valid]) => valid);

  async function submit() {
    if (!ready) return;
    try {
      await submitMutation.mutateAsync(plan!.id);
      toast.success('Budget plan submitted for review');
      navigate('/planning');
    } catch (submitError) {
      toast.error(extractApiError(submitError));
    }
  }

  return (
    <div className="mx-auto max-w-[1240px] space-y-5">
      <Link to="/planning" className="inline-flex items-center gap-1 text-xs font-semibold text-pine-700 no-underline hover:underline"><ArrowLeft size={14} /> Plan overview</Link>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2"><BudgetPlanStatusBadge status={plan.status} /><span className="text-code-data text-text-muted">{plan.id.slice(0, 8).toUpperCase()}</span></div>
          <h1 className="text-headline-lg">{plan.title}</h1>
          <p className="mt-1 text-sm text-text-muted">{plan.clubName} · FY {plan.fiscalYear} · {plan.planType === 'ANNUAL' ? 'Annual' : 'Ad-hoc'} plan</p>
        </div>
        {editable && (
          <div className="flex gap-2">
            <Link to={`/planning/${plan.id}/edit`} className="inline-flex h-10 items-center gap-2 rounded-md border border-border-default bg-white px-4 text-sm font-semibold text-text-primary no-underline hover:bg-slate-50"><Edit3 size={16} /> Edit draft</Link>
            <button type="button" onClick={() => void submit()} disabled={!ready || submitMutation.isPending} className="inline-flex h-10 items-center gap-2 rounded-md bg-pine-800 px-4 text-sm font-semibold text-white hover:bg-pine-700 disabled:opacity-50"><Send size={16} /> Submit for review</button>
          </div>
        )}
      </div>

      {plan.reviewComment && (
        <div className={`rounded-md border px-4 py-3 text-sm ${plan.status === 'REJECTED' ? 'border-red-300 bg-red-50 text-red-800' : 'border-amber-300 bg-amber-50 text-amber-900'}`}>
          <strong>Chairman comment:</strong> {plan.reviewComment}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-4">
        <InfoCard icon={<CalendarRange size={17} />} label="Plan period" value={`${formatDate(plan.startDate)} – ${formatDate(plan.endDate)}`} />
        <InfoCard icon={<CircleDollarSign size={17} />} label="Event total" value={formatVnd(eventTotal)} mono />
        <InfoCard icon={<CircleDollarSign size={17} />} label="Club Usage total" value={formatVnd(usageTotal)} mono />
        <div className="rounded-md bg-pine-900 p-4 text-white shadow-card"><p className="text-[11px] font-bold uppercase tracking-[0.06em] text-pine-100">Plan total</p><p className="mt-3 text-financial-lg">{formatVnd(plan.totalPlannedAmount)}</p></div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <section className="space-y-3">
          {plan.groups.map((group) => (
            <article key={group.id} className="overflow-hidden rounded-md border border-border-default bg-white shadow-card">
              <div className="flex items-center justify-between border-b border-border-default bg-slate-50 px-4 py-3">
                <div><h2 className="font-semibold">{group.name}</h2><p className="text-[11px] font-bold uppercase tracking-[0.05em] text-text-muted">{group.type.replace('_', ' ')}{group.scheduleType ? ` · ${group.scheduleType.replace('_', ' ')}` : ''}</p></div>
                <span className="text-financial-md">{formatVnd(group.subtotal)}</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border-subtle text-[11px] uppercase tracking-[0.05em] text-text-muted"><tr><th className="px-4 py-2.5">Item</th><th className="px-3 py-2.5">Category</th><th className="px-3 py-2.5 text-right">Unit price</th><th className="px-3 py-2.5 text-right">Qty × Occ.</th><th className="px-4 py-2.5 text-right">Line total</th></tr></thead>
                  <tbody>
                    {group.items.map((item) => (
                      <tr key={item.id} className="border-b border-border-subtle last:border-0"><td className="px-4 py-3 font-medium">{item.name}<p className="text-xs font-normal text-text-muted">{item.activeMonths.length ? `${item.activeMonths.length} active months` : item.unit}</p></td><td className="px-3 py-3"><span className="rounded-[4px] bg-pine-50 px-2 py-1 text-xs font-semibold text-pine-800">{item.category}</span></td><td className="px-3 py-3 text-right font-mono text-xs">{formatVnd(item.unitPrice)}</td><td className="px-3 py-3 text-right font-mono text-xs">{Number(item.quantity)} × {item.occurrences}</td><td className="px-4 py-3 text-right text-financial-md">{formatVnd(item.lineTotal)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </article>
          ))}
          {plan.groups.length === 0 && <div className="rounded-md border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-text-muted">This draft has no groups yet.</div>}
        </section>

        <aside className="h-fit rounded-md border border-border-default bg-white p-5 shadow-card xl:sticky xl:top-5">
          <h2 className="text-headline-sm">Submission checklist</h2>
          <p className="mt-1 text-xs text-text-muted">Every check must pass before submission.</p>
          <div className="mt-4 space-y-3">
            {checklist.map(([label, valid]) => <div key={label} className="flex items-start gap-2 text-sm"><CheckCircle2 size={16} className={valid ? 'mt-0.5 text-emerald-700' : 'mt-0.5 text-slate-300'} /><span className={valid ? 'text-text-primary' : 'text-text-muted'}>{label}</span></div>)}
          </div>
          <div className={`mt-5 rounded-md border p-3 text-xs ${ready ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-amber-200 bg-amber-50 text-amber-800'}`}>{ready ? 'Ready to submit for Chairman review.' : 'Return to edit and resolve the incomplete items.'}</div>
        </aside>
      </div>
    </div>
  );
}

function InfoCard({ icon, label, value, mono }: { icon: React.ReactNode; label: string; value: string; mono?: boolean }) {
  return <div className="rounded-md border border-border-default bg-white p-4 shadow-card"><div className="flex items-center gap-2 text-text-muted">{icon}<span className="text-[11px] font-bold uppercase tracking-[0.05em]">{label}</span></div><p className={`mt-3 text-sm font-semibold ${mono ? 'font-mono tabular-nums' : ''}`}>{value}</p></div>;
}
