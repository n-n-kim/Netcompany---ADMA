import { toast } from 'sonner';
import { useSubmitPlan } from '@/features/budget-review';
import { apiErrorList, apiErrorMessage } from '@/utils/api-error';

/** Submit / resubmit / send an adjustment straight away (no confirmation pop-up). */
export function useSubmitPlanNow() {
  const submit = useSubmitPlan();
  return {
    isPending: submit.isPending,
    send: (planId: string, kind: 'ORIGIN' | 'RESUBMIT' | 'ADDITION') =>
      submit.mutate(
        { planId },
        {
          onSuccess: () => toast.success(kind === 'ADDITION' ? 'Adjustment request sent' : 'Plan submitted'),
          onError: (e) => {
            const list = apiErrorList(e);
            toast.error(list.length ? list.join(' • ') : apiErrorMessage(e));
          },
        },
      ),
  };
}
