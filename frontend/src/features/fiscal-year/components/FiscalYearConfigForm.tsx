import { useState } from 'react';
import { toast } from 'sonner';
import { CalendarDays, Globe, Lock, Save, Send, Wallet, Delete, Calculator } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field } from '@/components/common/Field';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useRole } from '@/features/auth';
import type { FiscalYear, FiscalYearStatus } from '@/types/planning';
import { formatVnd, formatDate, formatShortMoney } from '@/utils/format';
import { apiErrorMessage } from '@/utils/api-error';
import {
  useCurrentFiscalYears,
  useFiscalYears,
  usePublishFiscalYear,
  useUpdateFiscalYear,
} from '../hooks/useFiscalYear';
import { BudgetAllocation } from './BudgetAllocation';

const formSchema = z
  .object({
    openDate: z.string().min(1, 'Planning open date is required'),
    deadline: z.string().min(1, 'Planning deadline is required'),
    pool: z
      .string()
      .min(1, 'Enter a budget pool')
      .refine((val) => {
        const num = Number(val.replace(/[^\d]/g, ''));
        return !Number.isNaN(num) && num > 0;
      }, 'Enter a budget pool > 0'),
  })
  .refine((data) => !data.openDate || !data.deadline || data.deadline > data.openDate, {
    message: 'Deadline must be after the open date',
    path: ['deadline'],
  });
type FormValues = z.infer<typeof formSchema>;

/* ── Helpers ─────────────────────────────────────────── */
const STATUS_STYLE: Record<FiscalYearStatus, string> = {
  DRAFT: 'bg-amber-100 text-amber-700',
  PLANNING: 'bg-emerald-100 text-emerald-700',
  OPERATING: 'bg-sky-100 text-sky-700',
  CLOSED: 'bg-slate-100 text-slate-600',
};
const STATUS_LABEL: Record<FiscalYearStatus, string> = {
  DRAFT: 'Draft',
  PLANNING: 'Published · planning',
  OPERATING: 'Operating',
  CLOSED: 'Closed',
};

/** Year filter + Config / Budget allocation tabs. Only the planning year (next year) can be configured; earlier years are view-only. */
export function FiscalYearConfig() {
  const current = useCurrentFiscalYears();
  const list = useFiscalYears();
  const [pickedId, setPickedId] = useState<string>();
  const [tab, setTab] = useState<'config' | 'allocation'>('config');

  if (current.isLoading || list.isLoading)
    return <p className="text-sm text-text-muted">Loading fiscal year…</p>;
  if (current.isError || list.isError)
    return (
      <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
        Could not load the fiscal year.
      </p>
    );
  const years = list.data ?? [];
  const defaultYear = current.data?.planning ?? current.data?.operating ?? years[0];
  const fy = years.find((y) => y.id === pickedId) ?? defaultYear;
  if (!fy) return <p className="text-sm text-text-muted">No fiscal year has been created yet.</p>;
  const planningYear = current.data?.planning?.year ?? new Date().getFullYear() + 1;
  const readOnly = fy.year < planningYear;

  return (
    <div className="flex flex-col gap-4">
      <select
        value={fy.id}
        onChange={(e) => setPickedId(e.target.value)}
        aria-label="Fiscal year"
        className="h-9 w-fit cursor-pointer rounded-md border border-border-default bg-white pr-8 pl-3 text-[13px] font-semibold text-text-primary shadow-sm focus:border-primary focus:outline-none"
      >
        {years.map((y) => (
          <option key={y.id} value={y.id}>
            FY{y.year}
          </option>
        ))}
      </select>

      <div className="flex items-end justify-between gap-4 border-b border-border-default">
        <div className="flex gap-6">
          {(
            [
              ['config', 'Config'],
              ['allocation', 'Budget Allocation'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={cn(
                '-mb-px border-b-2 pb-2.5 text-[14px] transition-colors',
                tab === key
                  ? 'border-[#164844] font-bold text-[#164844]'
                  : 'border-transparent font-medium text-text-muted hover:text-[#164844]',
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <span
          className={cn(
            'mb-2 rounded-full px-3 py-1 text-[11px] font-bold tracking-wide uppercase',
            STATUS_STYLE[fy.status],
          )}
        >
          {STATUS_LABEL[fy.status]}
        </span>
      </div>

      {tab === 'config' ? (
        <FiscalYearConfigForm key={fy.id + fy.updatedAt} fiscalYear={fy} readOnly={readOnly} />
      ) : (
        <BudgetAllocation fiscalYear={fy} />
      )}
    </div>
  );
}

/* ── Component ───────────────────────────────────────── */
export function FiscalYearConfigForm({
  fiscalYear,
  readOnly = false,
}: {
  fiscalYear: FiscalYear;
  readOnly?: boolean;
}) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [numpadOpen, setNumpadOpen] = useState(false);

  const { isChairman } = useRole();
  const publish = usePublishFiscalYear();
  const update = useUpdateFiscalYear();
  const saveDraft = update;

  // Published: only the deadline can still be extended. Operating / closed: read-only. FC: read-only.
  const locked = fiscalYear.status !== 'DRAFT';
  const isFullyLocked =
    readOnly || !isChairman || fiscalYear.status === 'OPERATING' || fiscalYear.status === 'CLOSED';
  const isOpenDateLocked = isFullyLocked || locked;
  const isDeadlineLocked = isFullyLocked;
  const isPoolLocked = isFullyLocked;

  const {
    register,
    handleSubmit,
    control,
    trigger,
    watch,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      openDate: fiscalYear.planningOpenDate ?? '',
      deadline: fiscalYear.planningDeadlineDate ?? '',
      pool: fiscalYear.targetBudgetPool ? String(fiscalYear.targetBudgetPool) : '',
    },
  });

  const openDateValue = watch('openDate');
  const deadlineValue = watch('deadline');
  const poolValue = watch('pool');
  const poolString = poolValue.replace(/[^\d]/g, '');
  const poolNumber = Number(poolString);
  const poolBigInt = poolString || '0';

  const handleNumpadInput = (val: string) => {
    const current = poolValue.replace(/[^\d]/g, '');
    if (current.length + val.length > 20) return;
    setValue('pool', current + val, { shouldValidate: true, shouldDirty: true });
  };

  const handleNumpadBackspace = () => {
    const current = poolValue.replace(/[^\d]/g, '');
    setValue('pool', current.slice(0, -1), { shouldValidate: true, shouldDirty: true });
  };

  const onSaveDraft = (data: FormValues) => {
    saveDraft.mutate(
      {
        id: fiscalYear.id,
        body: {
          planningOpenDate: data.openDate,
          planningDeadlineDate: data.deadline,
          targetBudgetPool: Number(data.pool.replace(/[^\d]/g, '')),
        },
      },
      {
        onSuccess: () => toast.success('Draft saved'),
        onError: (err) => toast.error(apiErrorMessage(err, 'Failed to save draft')),
      },
    );
  };

  const onUpdate = (data: FormValues) => {
    update.mutate(
      {
        id: fiscalYear.id,
        body: {
          planningDeadlineDate: data.deadline,
          targetBudgetPool: Number(data.pool.replace(/[^\d]/g, '')),
        },
      },
      {
        onSuccess: () => toast.success('Fiscal year updated'),
        onError: (err) => toast.error(apiErrorMessage(err, 'Failed to update')),
      },
    );
  };

  const onPublishClick = async () => {
    const isValid = await trigger();
    if (isValid) {
      setConfirmOpen(true);
    }
  };

  const handlePublish = () => {
    publish.mutate(fiscalYear.id, {
      onSuccess: () => {
        toast.success(`Fiscal year ${fiscalYear.year} published`);
        setConfirmOpen(false);
      },
      onError: (err) => toast.error(apiErrorMessage(err, 'Failed to publish')),
    });
  };

  return (
    <div className="flex flex-col gap-5">
      {isFullyLocked && (
        <div className="flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          <Lock size={14} />{' '}
          {readOnly
            ? `FY${fiscalYear.year} can only be viewed.`
            : isChairman
              ? 'This fiscal year is running and can no longer be edited.'
              : 'Only the Chairman can change the fiscal year.'}
        </div>
      )}

      <section className="rounded-xl border border-border-default bg-white p-6 shadow-sm">
        <h3 className="mb-5 text-base font-bold text-text-primary">Timeline configuration</h3>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <Field label="Planning opens" required error={errors.openDate?.message}>
            <Input type="date" {...register('openDate')} disabled={isOpenDateLocked} />
          </Field>

          <Field
            label="Submission deadline"
            required
            error={errors.deadline?.message}
            hint={
              locked && !isFullyLocked ? 'Published: the deadline can only be extended' : undefined
            }
          >
            <Input type="date" {...register('deadline')} disabled={isDeadlineLocked} />
          </Field>
        </div>
      </section>

      <section className="rounded-xl border border-border-default bg-white p-6 shadow-sm">
        <h3 className="mb-5 text-base font-bold text-text-primary">Budget pool configuration</h3>
        <div>
          <Field
            label="Total annual budget pool"
            required={!isPoolLocked}
            error={errors.pool?.message}
            hint={!isPoolLocked && poolNumber > 0 ? formatShortMoney(poolNumber) : undefined}
          >
            {isPoolLocked ? (
              <div className="w-full rounded-lg border border-border-default bg-slate-50 px-4 py-3">
                <div className="text-xl font-bold tracking-tight text-slate-900 tabular-nums">
                  {formatVnd(poolBigInt)}{' '}
                  <span className="text-base font-semibold text-slate-500">₫</span>
                </div>
              </div>
            ) : (
              <div className="flex w-full overflow-hidden rounded-lg border border-input shadow-sm focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50">
                <Controller
                  name="pool"
                  control={control}
                  render={({ field }) => (
                    <Input
                      name={field.name}
                      ref={field.ref}
                      onBlur={field.onBlur}
                      readOnly
                      value={field.value ? formatVnd(field.value.replace(/[^\d]/g, '') || '0') : ''}
                      className="flex-1 cursor-default rounded-none border-0 px-3 text-right text-base tabular-nums shadow-none focus-visible:ring-0"
                    />
                  )}
                />
                <div className="flex items-center border-l border-input bg-slate-50 px-3 text-slate-500">
                  ₫
                </div>
                <button
                  type="button"
                  onClick={() => setNumpadOpen(true)}
                  className="flex cursor-pointer items-center gap-1.5 border-l border-input bg-slate-100 px-4 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-200"
                >
                  <Calculator size={16} /> Adjust
                </button>
              </div>
            )}
          </Field>
        </div>
      </section>

      {!isFullyLocked && (
        <div className="flex items-center justify-end gap-3 rounded-xl border border-border-default bg-white p-4 shadow-sm">
          <Button
            variant={locked ? 'default' : 'outline'}
            size="xl"
            disabled={isFullyLocked || saveDraft.isPending || update.isPending}
            onClick={handleSubmit(locked ? onUpdate : onSaveDraft)}
            className={locked ? 'bg-pine-700 text-white hover:bg-pine-800' : ''}
          >
            <Save />{' '}
            {saveDraft.isPending || update.isPending ? 'Saving…' : locked ? 'Save' : 'Save draft'}
          </Button>
          {!locked && (
            <Button
              size="xl"
              disabled={isFullyLocked}
              className="bg-pine-700 text-white hover:bg-pine-800"
              onClick={onPublishClick}
            >
              <Send /> Publish
            </Button>
          )}
        </div>
      )}

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="p-6 sm:max-w-[600px]">
          <DialogHeader className="mb-2">
            <DialogTitle className="text-xl">Publish fiscal year {fiscalYear.year}?</DialogTitle>
            <DialogDescription className="text-base">
              Once published, clubs can submit their plans in the window below. Only the deadline
              can be extended afterwards.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-5 text-sm">
            <div className="grid grid-cols-[160px_1fr] items-start gap-2">
              <span className="flex items-center gap-1.5 font-medium text-slate-500">
                <CalendarDays size={16} /> Submission phase:
              </span>
              <span className="font-semibold text-slate-900">
                {formatDate(openDateValue)}{' '}
                <span className="px-1 font-normal text-slate-400">→</span>{' '}
                {formatDate(deadlineValue)}
              </span>
            </div>
            <div className="grid grid-cols-[160px_1fr] items-start gap-2">
              <span className="flex items-center gap-1.5 font-medium text-slate-500">
                <CalendarDays size={16} /> Fiscal year phase:
              </span>
              <span className="font-semibold text-slate-900">
                01/01/{fiscalYear.year} <span className="px-1 font-normal text-slate-400">→</span>{' '}
                31/12/{fiscalYear.year}
              </span>
            </div>
            <div className="grid grid-cols-[160px_1fr] items-start gap-2">
              <span className="flex items-center gap-1.5 font-medium text-slate-500">
                <Wallet size={16} /> Budget pool:
              </span>
              <span className="text-lg font-semibold text-slate-900">
                {formatVnd(poolNumber || 0)} ₫
              </span>
            </div>
          </div>
          <DialogFooter className="mt-6 gap-3 sm:space-x-0">
            <Button
              variant="outline"
              className="h-12 rounded-md px-8 text-base font-semibold"
              onClick={() => setConfirmOpen(false)}
            >
              Cancel
            </Button>
            <Button
              className="h-12 rounded-md bg-pine-700 px-10 text-base font-semibold text-white hover:bg-pine-800"
              disabled={publish.isPending}
              onClick={handlePublish}
            >
              {publish.isPending ? 'Publishing…' : 'Publish'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={numpadOpen} onOpenChange={setNumpadOpen}>
        <DialogContent className="p-4 sm:max-w-[320px] sm:p-5">
          <DialogHeader className="sr-only">
            <DialogTitle>Enter amount</DialogTitle>
            <DialogDescription>Use numpad to enter amount</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <div className="rounded-xl border border-border-default bg-slate-50 px-4 py-3 text-right">
              <div className="text-2xl font-bold tracking-tight break-all text-slate-900 tabular-nums">
                {poolValue ? formatVnd(poolBigInt) : '0'}{' '}
                <span className="inline-block text-lg font-semibold text-slate-500">₫</span>
              </div>
              <div className="min-h-[20px] text-sm font-medium text-slate-500">
                {poolNumber > 0 ? formatShortMoney(poolNumber) : ''}
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
                <Button
                  key={num}
                  type="button"
                  variant="outline"
                  className="h-12 text-lg font-semibold shadow-sm"
                  onClick={() => handleNumpadInput(num.toString())}
                >
                  {num}
                </Button>
              ))}
              <Button
                type="button"
                variant="outline"
                className="h-12 text-lg font-semibold shadow-sm"
                onClick={() => handleNumpadInput('000')}
              >
                000
              </Button>
              <Button
                type="button"
                variant="outline"
                className="h-12 text-lg font-semibold shadow-sm"
                onClick={() => handleNumpadInput('0')}
              >
                0
              </Button>
              <Button
                type="button"
                variant="outline"
                className="h-12 text-slate-500 shadow-sm"
                onClick={handleNumpadBackspace}
              >
                <Delete size={20} />
              </Button>
            </div>
            <Button
              className="mt-2 h-11 w-full text-base font-semibold"
              onClick={() => setNumpadOpen(false)}
            >
              Done
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
