import { useState } from 'react';
import { Link } from 'react-router';
import { Check, Clock3, Eye, MessageSquareWarning, Search, X } from 'lucide-react';
import { toast } from 'sonner';
import { BudgetPlanStatusBadge } from '@/features/budget-plan/components/BudgetPlanStatusBadge';
import { useBudgetPlans, useDecideBudgetPlan } from '@/features/budget-plan';
import type { BudgetPlan, BudgetPlanDecision } from '@/features/budget-plan';
import { extractApiError, formatDate, formatVnd } from '@/features/budget-plan/utils';

export default function ApprovalQueuePage() {
  const { data: submitted = [], isLoading } = useBudgetPlans('SUBMITTED');
  const mutation = useDecideBudgetPlan();
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<BudgetPlan | null>(null);
  const [comment, setComment] = useState('');
  const visible = submitted.filter((plan) => `${plan.title} ${plan.clubName}`.toLowerCase().includes(search.toLowerCase()));
  const submittedValue = submitted.reduce((sum, plan) => sum + Number(plan.totalPlannedAmount), 0);

  async function decide(decision: BudgetPlanDecision) {
    if (!selected) return;
    if (decision !== 'APPROVE' && !comment.trim()) {
      toast.error('Add a comment before requesting changes or rejecting.');
      return;
    }
    try {
      await mutation.mutateAsync({ id: selected.id, decision, comment: comment.trim() || undefined });
      toast.success(decision === 'APPROVE' ? 'Budget plan approved' : decision === 'REQUEST_CHANGES' ? 'Changes requested' : 'Budget plan rejected');
      setSelected(null);
      setComment('');
    } catch (error) {
      toast.error(extractApiError(error));
    }
  }

  return (
    <div className="mx-auto max-w-[1320px] space-y-5">
      <div><p className="text-xs font-semibold text-pine-700">Budget Review / Approval queue</p><h1 className="mt-1 text-headline-lg">Budget plan approval</h1><p className="mt-1 text-sm text-text-muted">Review submitted annual and ad-hoc plans across all clubs.</p></div>
      <div className="grid overflow-hidden rounded-md bg-pine-900 text-white md:grid-cols-3">
        <QueueMetric label="Awaiting review" value={String(submitted.length)} />
        <QueueMetric label="Submitted value" value={formatVnd(submittedValue)} />
        <QueueMetric label="Oldest waiting" value={submitted.length ? 'Today' : '—'} />
      </div>
      <section className="overflow-hidden rounded-md border border-border-default bg-white shadow-card">
        <div className="border-b border-border-default p-4"><div className="relative max-w-md"><Search size={15} className="absolute left-3 top-3 text-text-muted" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by plan name or club" className="h-10 w-full rounded-md border border-border-default pl-9 pr-3 text-sm outline-none focus:border-pine-700" /></div></div>
        {isLoading ? <div className="p-10 text-center text-text-muted">Loading approval queue…</div> : visible.length === 0 ? <div className="p-12 text-center"><Clock3 className="mx-auto text-pine-700" /><h2 className="mt-3 font-semibold">Approval queue is clear</h2><p className="mt-1 text-sm text-text-muted">Submitted budget plans will appear here.</p></div> : (
          <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-50 text-[11px] uppercase tracking-[0.05em] text-text-muted"><tr><th className="px-5 py-3">Budget plan</th><th className="px-4 py-3">Club</th><th className="px-4 py-3">Submitted</th><th className="px-4 py-3 text-right">Requested</th><th className="px-4 py-3">Status</th><th className="px-5 py-3" /></tr></thead><tbody>{visible.map((plan) => <tr key={plan.id} className="border-t border-border-subtle hover:bg-slate-50"><td className="px-5 py-4"><p className="font-semibold">{plan.title}</p><p className="text-xs text-text-muted">{plan.groupCount} groups · {plan.itemCount} items</p></td><td className="px-4 py-4">{plan.clubName}</td><td className="px-4 py-4 text-code-data">{formatDate(plan.submittedAt)}</td><td className="px-4 py-4 text-right text-financial-md">{formatVnd(plan.totalPlannedAmount)}</td><td className="px-4 py-4"><BudgetPlanStatusBadge status={plan.status} /></td><td className="px-5 py-4 text-right"><button onClick={() => setSelected(plan)} className="inline-flex h-8 items-center gap-1 rounded-md bg-pine-800 px-3 text-xs font-semibold text-white"><Eye size={14} /> Review</button></td></tr>)}</tbody></table></div>
        )}
      </section>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-md bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-border-default p-5"><div><p className="text-[11px] font-bold uppercase tracking-[0.05em] text-pine-700">Chairman review</p><h2 className="mt-1 text-headline-sm">{selected.title}</h2><p className="mt-1 text-xs text-text-muted">{selected.clubName} · {selected.groupCount} groups · {selected.itemCount} items</p></div><button onClick={() => setSelected(null)} className="flex size-8 items-center justify-center rounded-md hover:bg-slate-100"><X size={17} /></button></div>
            <div className="space-y-4 p-5">
              <div className="rounded-md bg-pine-900 p-4 text-white"><p className="text-[11px] font-bold uppercase tracking-[0.06em] text-pine-100">Total requested</p><p className="mt-2 text-financial-lg">{formatVnd(selected.totalPlannedAmount)}</p></div>
              <div className="space-y-2">{selected.groups.map((group) => <div key={group.id} className="flex items-center justify-between rounded-md border border-border-default px-4 py-3"><div><p className="font-semibold">{group.name}</p><p className="text-xs text-text-muted">{group.type.replace('_', ' ')} · {group.items.length} items</p></div><span className="text-financial-md">{formatVnd(group.subtotal)}</span></div>)}</div>
              <label className="block space-y-1.5"><span className="text-xs font-semibold text-text-secondary">Review comment</span><textarea value={comment} onChange={(event) => setComment(event.target.value)} placeholder="Optional for approval; required for changes or rejection" className="min-h-24 w-full rounded-md border border-border-default p-3 text-sm outline-none focus:border-pine-700" /></label>
              <Link to={`/planning/${selected.id}`} className="inline-flex items-center gap-1 text-sm font-semibold text-pine-700">Open full plan details</Link>
            </div>
            <div className="flex flex-wrap justify-end gap-2 border-t border-border-default bg-slate-50 p-4"><button onClick={() => void decide('REJECT')} disabled={mutation.isPending} className="inline-flex h-10 items-center gap-2 rounded-md border border-red-300 bg-white px-4 text-sm font-semibold text-red-700"><X size={15} /> Reject</button><button onClick={() => void decide('REQUEST_CHANGES')} disabled={mutation.isPending} className="inline-flex h-10 items-center gap-2 rounded-md border border-amber-300 bg-amber-50 px-4 text-sm font-semibold text-amber-800"><MessageSquareWarning size={15} /> Request changes</button><button onClick={() => void decide('APPROVE')} disabled={mutation.isPending} className="inline-flex h-10 items-center gap-2 rounded-md bg-pine-800 px-4 text-sm font-semibold text-white"><Check size={16} /> Approve plan</button></div>
          </div>
        </div>
      )}
    </div>
  );
}

function QueueMetric({ label, value }: { label: string; value: string }) {
  return <div className="border-b border-white/15 p-5 last:border-0 md:border-r md:border-b-0"><p className="text-[11px] font-bold uppercase tracking-[0.06em] text-pine-100">{label}</p><p className="mt-2 text-xl font-semibold font-mono tabular-nums">{value}</p></div>;
}
