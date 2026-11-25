import { useNavigate } from 'react-router';
import { ArrowLeft, Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ReviewDecision, ReviewEvent, ReviewPlan } from '../types';
import { eventStats, percent } from '../utils/review';
import { Breadcrumbs, DecisionBadge, ProgressBar } from './ReviewParts';

function StepDot({ n, state }: { n: number; state: 'done' | 'active' | 'todo' }) {
  return (
    <span
      className={cn(
        'size-9 rounded-full flex items-center justify-center text-[13px] font-bold border-2 shrink-0',
        state === 'done' && 'bg-[#2F855A] border-[#2F855A] text-white',
        state === 'active' && 'bg-[#103633] border-[#103633] text-white',
        state === 'todo' && 'bg-white border-[#CBD5E0] text-[#A0AEC0]',
      )}
    >
      {state === 'done' ? <Check size={16} strokeWidth={3} /> : n}
    </span>
  );
}

const stepLabel = (d: ReviewDecision, progress?: string) =>
  d === 'APPROVED' ? 'Approved' : d === 'CHANGE_REQUESTED' ? 'Change requested' : progress ? `In review (${progress})` : 'In review';

/** Title, breadcrumbs and the 3-step progress (Event info → Detail budget → Done) of one event. */
export function EventReviewHeader({
  plan,
  event,
  step,
  crumb,
}: {
  plan: ReviewPlan;
  event: ReviewEvent;
  step: 1 | 2;
  crumb?: string;
}) {
  const navigate = useNavigate();
  const stats = eventStats(event);
  const done = stats.decision === 'APPROVED';
  const budgetProgress = percent(stats.itemsApproved, stats.itemCount);

  const s1 = stats.infoDecision === 'APPROVED' ? 'done' : step === 1 ? 'active' : 'todo';
  const s2 = stats.budgetDecision === 'APPROVED' ? 'done' : step === 2 ? 'active' : 'todo';

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <Breadcrumbs
            items={[
              { label: 'Budget Review' },
              { label: 'Approval Queue', to: '/approval-queue' },
              { label: plan.code, to: `/approval-queue/${plan.id}` },
              ...(crumb
                ? [{ label: event.title, to: `/approval-queue/${plan.id}/events/${event.id}` }, { label: crumb }]
                : [{ label: event.code }]),
            ]}
          />
          <div className="flex items-center gap-3 mt-1.5">
            <h1 className="text-[24px] font-bold tracking-tight text-text-primary">{event.title}</h1>
            <DecisionBadge decision={stats.decision} label={done ? 'Approved' : stats.decision === 'PENDING' ? 'In review' : undefined} />
          </div>
          <p className="text-[12px] text-text-muted mt-0.5">
            {plan.club.name} · Round #{plan.versionNo} · {plan.submitType === 'ORIGIN' ? 'First submission' : plan.submitType === 'RESUBMIT' ? 'Resubmission' : 'Adjustment request'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate(`/approval-queue/${plan.id}`)}
          className="flex items-center gap-1.5 px-3.5 py-2 text-[12px] font-semibold border border-[#E2E8F0] bg-white rounded-md hover:bg-[#F7FAFA] shrink-0"
        >
          <ArrowLeft size={14} /> Back to plan review
        </button>
      </div>

      {/* Stepper */}
      <div className="bg-white rounded-lg border border-[#EDF2F7] shadow-sm px-8 py-4 flex items-center gap-4">
        <button type="button" onClick={() => navigate(`/approval-queue/${plan.id}/events/${event.id}`)} className="flex flex-col items-center gap-1 min-w-28">
          <StepDot n={1} state={s1} />
          <span className="text-[12px] font-semibold text-text-primary">Event Info</span>
          <span className={cn('text-[10px] font-bold uppercase', stats.infoDecision === 'APPROVED' ? 'text-[#2F855A]' : 'text-text-muted')}>
            {stepLabel(stats.infoDecision)}
          </span>
        </button>
        <div className={cn('flex-1 h-0.5', stats.infoDecision === 'APPROVED' ? 'bg-[#2F855A]' : 'bg-[#E2E8F0]')} />
        <button type="button" onClick={() => navigate(`/approval-queue/${plan.id}/events/${event.id}/budget`)} className="flex flex-col items-center gap-1 min-w-28">
          <StepDot n={2} state={s2} />
          <span className="text-[12px] font-semibold text-text-primary">Detail Budget</span>
          <span className={cn('text-[10px] font-bold uppercase', stats.budgetDecision === 'APPROVED' ? 'text-[#2F855A]' : 'text-text-muted')}>
            {stepLabel(stats.budgetDecision, `${stats.itemsApproved}/${stats.itemCount}`)}
          </span>
        </button>
        <div className="flex-1 flex flex-col gap-1">
          <div className="flex items-center justify-between text-[10px] text-text-muted">
            <span>
              {stats.itemsApproved} of {stats.itemCount} items
            </span>
            <span className="font-bold text-[#2F855A]">{budgetProgress}% approved</span>
          </div>
          <ProgressBar value={budgetProgress} />
        </div>
        <div className="flex flex-col items-center gap-1 min-w-28">
          <StepDot n={3} state={done ? 'done' : 'todo'} />
          <span className={cn('text-[12px] font-semibold', done ? 'text-text-primary' : 'text-text-muted')}>Done</span>
          <span className="text-[10px] font-bold uppercase text-text-muted">{done ? 'Event approved' : 'Pending 100%'}</span>
        </div>
      </div>
    </div>
  );
}
