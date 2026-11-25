import { useState } from 'react';
import { toast } from 'sonner';
import { AlertTriangle, CheckCircle2, Loader2, Send } from 'lucide-react';
import { Button, Modal, Vnd } from '@/components/common/kit';
import { ChangePill, fieldLabel, useSubmitPlan } from '@/features/budget-review';
import { apiErrorList, apiErrorMessage } from '@/utils/api-error';
import type { BudgetPlan } from '@/types/planning';
import { usePlanDiff, usePlanSummary, usePlanValidation } from '../api/usePlanning';

const TITLES = {
  ORIGIN: 'Submit plan to the Chairman',
  RESUBMIT: 'Resubmit the fixed plan',
  ADDITION: 'Send an adjustment request',
} as const;

/**
 * Checks the plan, shows what changes (resubmit / adjustment) and submits.
 * The submission type comes from the plan status (the backend decides it too).
 */
export function SubmitPlanDialog({
  plan,
  kind,
  onClose,
  onSubmitted,
}: {
  plan: BudgetPlan;
  kind: keyof typeof TITLES;
  onClose: () => void;
  onSubmitted?: () => void;
}) {
  const [note, setNote] = useState('');
  const validation = usePlanValidation(plan.id);
  const summary = usePlanSummary(plan.id);
  const diff = usePlanDiff(plan.id, kind === 'ADDITION' ? 'approved' : 'latest', kind !== 'ORIGIN');
  const submit = useSubmitPlan();
  const [serverErrors, setServerErrors] = useState<string[]>([]);

  const errors = validation.data?.errors ?? [];
  const changes = diff.data?.changes ?? [];
  const blocked =
    validation.isLoading || errors.length > 0 || (kind === 'ADDITION' && (!note.trim() || changes.length === 0)) || submit.isPending;

  const send = () =>
    submit.mutate(
      { planId: plan.id, note: note.trim() || undefined },
      {
        onSuccess: () => {
          toast.success(kind === 'ADDITION' ? 'Adjustment request sent' : 'Plan submitted');
          onSubmitted?.();
          onClose();
        },
        onError: (e) => {
          const list = apiErrorList(e);
          setServerErrors(list);
          if (!list.length) toast.error(apiErrorMessage(e));
        },
      },
    );

  return (
    <Modal
      title={TITLES[kind]}
      icon={<Send size={16} className="text-[#103633]" />}
      onClose={onClose}
      width="max-w-xl"
      footer={
        <>
          <span className="text-[12px] text-text-muted flex-1">
            Total <Vnd amount={summary.data?.grandTotal} className="font-semibold text-text-primary" />
          </span>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={blocked} onClick={send}>
            {submit.isPending && <Loader2 size={13} className="animate-spin" />}
            {kind === 'ADDITION' ? 'Send request' : 'Submit'}
          </Button>
        </>
      }
    >
      <div className="p-5 flex flex-col gap-4 text-[13px]">
        {validation.isLoading ? (
          <p className="flex items-center gap-2 text-text-muted">
            <Loader2 size={14} className="animate-spin" /> Checking the plan…
          </p>
        ) : errors.length ? (
          <div className="rounded-md border border-[#FEB2B2] bg-[#FFF5F5] p-3">
            <p className="flex items-center gap-1.5 font-semibold text-[#C53030]">
              <AlertTriangle size={14} /> Fix these before submitting
            </p>
            <ul className="mt-1.5 list-disc pl-5 text-[12px] text-[#742A2A] flex flex-col gap-0.5">
              {errors.map((e, i) => (
                <li key={i}>{e.message}</li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="flex items-center gap-1.5 text-[#276749]">
            <CheckCircle2 size={14} /> The plan is complete.
          </p>
        )}

        {kind !== 'ORIGIN' && (
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-text-muted">
              {kind === 'ADDITION' ? 'Changes since the approved plan' : 'Changes since the last submission'}
            </p>
            {diff.isLoading ? (
              <p className="text-text-muted mt-1">Loading…</p>
            ) : changes.length ? (
              <ul className="mt-1.5 flex flex-col gap-1 max-h-48 overflow-y-auto">
                {changes.map((c) => (
                  <li key={c.targetType + c.targetId} className="flex items-center gap-2 text-[12px]">
                    <ChangePill change={c.change} />
                    <span className="font-medium">{c.label}</span>
                    {c.fields.length > 0 && <span className="text-text-muted truncate">{c.fields.map(fieldLabel).join(', ')}</span>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-text-muted mt-1">{kind === 'ADDITION' ? 'Nothing changed yet. Edit the plan first.' : 'No change.'}</p>
            )}
          </div>
        )}

        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-text-muted">
            {kind === 'ADDITION' ? 'Reason of the adjustment *' : 'Note to the Chairman (optional)'}
          </span>
          <textarea
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={kind === 'ADDITION' ? 'Why does the approved budget need to change?' : 'Anything the Chairman should know'}
            className="rounded-md border border-[#E2E8F0] px-3 py-2 focus:outline-none focus:border-[#103633] resize-none"
          />
        </label>

        {serverErrors.length > 0 && (
          <ul className="rounded-md border border-[#FEB2B2] bg-[#FFF5F5] p-3 list-disc pl-6 text-[12px] text-[#742A2A]">
            {serverErrors.map((e, i) => (
              <li key={i}>{e}</li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
}
