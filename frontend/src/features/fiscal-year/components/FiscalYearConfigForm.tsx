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
import {
  usePublishFiscalYear,
  useSaveDraftFiscalYear,
  useUpdateFiscalYear,
} from '@/features/fiscal-year/hooks/useFiscalYear';
import type { FiscalYear, FiscalYearStatus } from '@/features/fiscal-year/types';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { formSchema, type FormValues } from '@/features/fiscal-year/schemas/fiscal-year.schema';
import { toLocalInput, toIso, formatVnd, formatDisplay, formatShortMoney } from '@/utils/format';

/* ── Helpers ─────────────────────────────────────────── */
const STATUS_STYLE: Record<FiscalYearStatus, string> = {

  DRAFT: 'bg-amber-100 text-amber-700',
  PUBLISHED: 'bg-emerald-100 text-emerald-700',
};



/* ── Component ───────────────────────────────────────── */
export function FiscalYearConfigForm({ fiscalYear }: { fiscalYear: FiscalYear }) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [numpadOpen, setNumpadOpen] = useState(false);

  const saveDraft = useSaveDraftFiscalYear(fiscalYear.id);
  const publish = usePublishFiscalYear(fiscalYear.id);
  const update = useUpdateFiscalYear(fiscalYear.id);

  const locked = fiscalYear.status === 'PUBLISHED';
  const now = new Date();
  const startedDate = fiscalYear.startedDate ? new Date(fiscalYear.startedDate) : null;
  const isFullyLocked = startedDate ? now >= startedDate : false;
  
  const oldOpenDate = fiscalYear.submissionOpenDate ? new Date(fiscalYear.submissionOpenDate) : null;
  const isOpenDateLocked = isFullyLocked || (locked && oldOpenDate ? oldOpenDate <= now : false);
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

      openDate: toLocalInput(fiscalYear.submissionOpenDate),
      deadline: toLocalInput(fiscalYear.submissionDeadlineDate),
      pool: fiscalYear.targetBudgetPool ? String(fiscalYear.targetBudgetPool) : '',
    },
  });

  const openDateValue = watch('openDate');
  const deadlineValue = watch('deadline');
  const poolValue = watch('pool');
  const poolString = poolValue.replace(/[^\d]/g, '');
  const poolNumber = Number(poolString);
  const poolBigInt = poolString ? BigInt(poolString) : 0n;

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
        submissionOpenDate: toIso(data.openDate),
        submissionDeadlineDate: toIso(data.deadline),
        targetBudgetPool: Number(data.pool.replace(/[^\d]/g, '')),
      },
      {
        onSuccess: () => toast.success('Draft saved'),
        onError: (err: any) => toast.error(err.response?.data?.message || 'Failed to save draft'),
      }
    );
  };

  const onUpdate = (data: FormValues) => {
    update.mutate(
      {
        submissionOpenDate: toIso(data.openDate),
        submissionDeadlineDate: toIso(data.deadline),
        targetBudgetPool: Number(data.pool.replace(/[^\d]/g, '')),
      },
      {
        onSuccess: () => toast.success('Fiscal year updated'),
        onError: (err: any) => toast.error(err.response?.data?.message || 'Failed to update'),
      }
    );
  };

  const onPublishClick = async () => {
    const isValid = await trigger();
    if (!isValid) return;

    const deadline = new Date(deadlineValue);
    if (startedDate && deadline > startedDate) {
      toast.error('Submission deadline must be on or before the fiscal year start date');
      return;
    }

    saveDraft.mutate(
      {
        submissionOpenDate: toIso(openDateValue),
        submissionDeadlineDate: toIso(deadlineValue),
        targetBudgetPool: Number(poolValue.replace(/[^\d]/g, '')),
      },
      {
        onSuccess: () => setConfirmOpen(true),
        onError: (err: any) =>
          toast.error(err.response?.data?.message || 'Failed to save fiscal year before publishing'),
      },
    );
  };

  const handlePublish = () => {
    publish.mutate(undefined, {
      onSuccess: () => {
        toast.success(`Fiscal year ${fiscalYear.year} published`);
        setConfirmOpen(false);
      },
      onError: (err: any) => toast.error(err.response?.data?.message || 'Failed to publish'),
    });
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-text-primary">Fiscal year {fiscalYear.year}</h2>
        </div>
        <span
          className={cn(
            'rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wide',
            STATUS_STYLE[fiscalYear.status],
          )}
        >
          {fiscalYear.status}
        </span>
      </div>

      {isFullyLocked && (
        <div className="flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          <Lock size={14} /> This fiscal year has already started and can no longer be edited.
        </div>
      )}

      <section className="rounded-xl border border-border-default bg-white p-6 shadow-sm">
        <h3 className="mb-5 text-base font-bold text-text-primary">Timeline configuration</h3>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <Field label="Submission opens" required error={errors.openDate?.message}>
            <Input
              type="datetime-local"
              {...register('openDate')}
              disabled={isOpenDateLocked}
            />
          </Field>

          <Field label="Submission deadline" required error={errors.deadline?.message}>
            <Input
              type="datetime-local"
              {...register('deadline')}
              disabled={isDeadlineLocked}
            />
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
                  {formatVnd(poolBigInt)} <span className="text-base font-semibold text-slate-500">₫</span>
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
                      value={field.value ? formatVnd(field.value.replace(/[^\d]/g, '') ? BigInt(field.value.replace(/[^\d]/g, '')) : 0n) : ''}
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

      <div className="flex items-center justify-end gap-3 rounded-xl border border-border-default bg-white p-4 shadow-sm">
        <Button
          variant={locked ? 'default' : 'outline'}
          size="xl"
          disabled={isFullyLocked || saveDraft.isPending || update.isPending}
          onClick={handleSubmit(locked ? onUpdate : onSaveDraft)}
          className={locked ? 'bg-pine-700 text-white hover:bg-pine-800' : ''}
        >
          <Save /> {saveDraft.isPending || update.isPending ? 'Saving…' : (locked ? 'Save' : 'Save draft')}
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

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="sm:max-w-[600px] p-6">
          <DialogHeader className="mb-2">
            <DialogTitle className="text-xl">Publish fiscal year {fiscalYear.year}?</DialogTitle>
            <DialogDescription className="text-base">
              Once published, the configuration is locked and clubs can start submitting plans.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-5 text-sm">
            <div className="grid grid-cols-[160px_1fr] items-start gap-2">
              <span className="flex items-center gap-1.5 font-medium text-slate-500">
                <CalendarDays size={16} /> Submission phase:
              </span>
              <span className="font-semibold text-slate-900">
                {formatDisplay(openDateValue)} <span className="font-normal text-slate-400 px-1">→</span> {formatDisplay(deadlineValue)}
              </span>
            </div>
            <div className="grid grid-cols-[160px_1fr] items-start gap-2">
              <span className="flex items-center gap-1.5 font-medium text-slate-500">
                <CalendarDays size={16} /> Fiscal year phase:
              </span>
              <span className="font-semibold text-slate-900">
                {formatDisplay(fiscalYear.startedDate as any)} <span className="font-normal text-slate-400 px-1">→</span> {formatDisplay(fiscalYear.endedDate as any)}
              </span>
            </div>
            <div className="grid grid-cols-[160px_1fr] items-start gap-2">
              <span className="flex items-center gap-1.5 font-medium text-slate-500">
                <Wallet size={16} /> Budget pool:
              </span>
              <span className="font-semibold text-slate-900 text-lg">
                {formatVnd(poolNumber || 0)} ₫
              </span>
            </div>
          </div>
          <DialogFooter className="mt-6 gap-3 sm:space-x-0">
            <Button variant="outline" className="h-12 rounded-md px-8 text-base font-semibold" onClick={() => setConfirmOpen(false)}>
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
        <DialogContent className="sm:max-w-[320px] p-4 sm:p-5">
          <DialogHeader className="sr-only">
            <DialogTitle>Enter amount</DialogTitle>
            <DialogDescription>Use numpad to enter amount</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <div className="rounded-xl border border-border-default bg-slate-50 px-4 py-3 text-right">
              <div className="break-all text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
                {poolValue ? formatVnd(poolBigInt) : '0'} <span className="inline-block text-lg font-semibold text-slate-500">₫</span>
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
              <Button type="button" variant="outline" className="h-12 text-lg font-semibold shadow-sm" onClick={() => handleNumpadInput('000')}>
                000
              </Button>
              <Button type="button" variant="outline" className="h-12 text-lg font-semibold shadow-sm" onClick={() => handleNumpadInput('0')}>
                0
              </Button>
              <Button type="button" variant="outline" className="h-12 text-slate-500 shadow-sm" onClick={handleNumpadBackspace}>
                <Delete size={20} />
              </Button>
            </div>
            <Button className="mt-2 h-11 w-full text-base font-semibold" onClick={() => setNumpadOpen(false)}>
              Done
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
