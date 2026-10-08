import { useState } from 'react';
import { toast } from 'sonner';
import { CalendarDays, Globe, Lock, Save, Send, Wallet, Delete } from 'lucide-react';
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
} from '@/features/fiscal-year/hooks/useFiscalYear';
import type { FiscalYear, FiscalYearStatus } from '@/features/fiscal-year/types';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { formSchema, type FormValues } from '@/features/fiscal-year/schemas/fiscal-year.schema';
import { toLocalInput, toIso, formatVnd, formatDisplay, formatShortMoney } from '@/utils/format';

/* ── Helpers ─────────────────────────────────────────── */
const STATUS_STYLE: Record<FiscalYearStatus, string> = {
  INITIAL: 'bg-slate-100 text-slate-600',
  DRAFT: 'bg-amber-100 text-amber-700',
  PUBLISHED: 'bg-emerald-100 text-emerald-700',
};

const handlePoolChange = (e: React.ChangeEvent<HTMLInputElement>, onChange: (v: string) => void) => {
  const input = e.target;
  const cursor = input.selectionStart ?? 0;
  
  const valueBeforeCursor = input.value.slice(0, cursor);
  const digitsBeforeCursor = valueBeforeCursor.replace(/[^\d]/g, '').length;
  
  const numericValue = input.value.replace(/[^\d]/g, '');
  onChange(numericValue);

  window.requestAnimationFrame(() => {
    let newCursor = 0;
    let digitsSeen = 0;
    for (let i = 0; i < input.value.length; i++) {
      if (/\d/.test(input.value[i])) {
        digitsSeen++;
      }
      if (digitsSeen === digitsBeforeCursor) {
        newCursor = i + 1;
        while (newCursor < input.value.length && /[^\d]/.test(input.value[newCursor])) {
          newCursor++;
        }
        break;
      }
    }
    input.setSelectionRange(newCursor, newCursor);
  });
};

/* ── Component ───────────────────────────────────────── */
export function FiscalYearConfigForm({ fiscalYear }: { fiscalYear: FiscalYear }) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [numpadOpen, setNumpadOpen] = useState(false);

  const saveDraft = useSaveDraftFiscalYear(fiscalYear.id);
  const publish = usePublishFiscalYear(fiscalYear.id);

  const locked = fiscalYear.status === 'PUBLISHED';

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
        onError: () => toast.error('Failed to save draft'),
      }
    );
  };

  const onPublishClick = async () => {
    const isValid = await trigger();
    if (isValid) {
      setConfirmOpen(true);
    }
  };

  const handlePublish = () => {
    publish.mutate(undefined, {
      onSuccess: () => {
        toast.success(`Fiscal year ${fiscalYear.year} published`);
        setConfirmOpen(false);
      },
      onError: () => toast.error('Failed to publish'),
    });
  };

  return (
    <div className="flex flex-col gap-5">
      <section className="rounded-xl border border-border-default bg-white p-6 shadow-sm">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-text-primary">Fiscal year {fiscalYear.year}</h2>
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

        {locked && (
          <div className="mb-5 flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
            <Lock size={14} /> This fiscal year is published and can no longer be edited.
          </div>
        )}

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">

          <Field label="Submission opens" required error={errors.openDate?.message}>
            <Input
              type="datetime-local"
              {...register('openDate')}
              disabled={locked}
            />
          </Field>

          <Field label="Submission deadline" required error={errors.deadline?.message}>
            <Input
              type="datetime-local"
              {...register('deadline')}
              disabled={locked}
            />
          </Field>

          <div className="md:col-span-2">
            <Field
              label="Total annual budget pool"
              required={!locked}
              error={errors.pool?.message}
              hint={!locked && poolNumber > 0 ? formatShortMoney(poolNumber) : undefined}
            >
              {locked ? (
                <div className="w-full max-w-[320px] rounded-lg border border-border-default bg-slate-50 px-4 py-3">
                  <div className="text-xl font-bold tracking-tight text-slate-900 tabular-nums">
                    {formatVnd(poolBigInt)} <span className="text-base font-semibold text-slate-500">₫</span>
                  </div>
                </div>
              ) : (
                <div className="flex w-full max-w-[320px] overflow-hidden rounded-lg border border-input shadow-sm focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50">
                  <Controller
                    name="pool"
                    control={control}
                    render={({ field }) => (
                      <Input
                        name={field.name}
                        ref={field.ref}
                        onBlur={field.onBlur}
                        inputMode="numeric"
                        maxLength={26}
                        value={field.value ? formatVnd(field.value.replace(/[^\d]/g, '') ? BigInt(field.value.replace(/[^\d]/g, '')) : 0n) : ''}
                        onChange={(e) => handlePoolChange(e, field.onChange)}
                        className="flex-1 rounded-none border-0 px-3 text-right text-base tabular-nums shadow-none focus-visible:ring-0"
                      />
                    )}
                  />
                  <button
                    type="button"
                    onClick={() => setNumpadOpen(true)}
                    className="flex cursor-pointer items-center border-l border-input bg-slate-100 px-3 text-sm font-semibold text-slate-500 transition-colors hover:bg-slate-200"
                  >
                    ₫
                  </button>
                </div>
              )}
            </Field>
          </div>
        </div>
      </section>

      <div className="flex items-center justify-end gap-3 rounded-xl border border-border-default bg-white p-4 shadow-sm">
        <Button
          variant="outline"
          size="xl"
          disabled={locked || saveDraft.isPending}
          onClick={handleSubmit(onSaveDraft)}
        >
          <Save /> {saveDraft.isPending ? 'Saving…' : 'Save draft'}
        </Button>
        <Button
          size="xl"
          disabled={locked}
          className="bg-pine-700 text-white hover:bg-pine-800"
          onClick={onPublishClick}
        >
          <Send /> Publish
        </Button>
      </div>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Publish fiscal year {fiscalYear.year}?</DialogTitle>
            <DialogDescription>
              Once published, the configuration is locked and clubs can start submitting plans.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 rounded-lg bg-surface p-3 text-sm">
            <div className="flex items-center gap-2">
              <CalendarDays size={14} className="text-text-muted" />
              <span>
                <b>{formatDisplay(openDateValue)}</b> → <b>{formatDisplay(deadlineValue)}</b>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Wallet size={14} className="text-text-muted" />
              <span>
                <b>{formatVnd(poolNumber || 0)}</b> VND pool
              </span>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>
              Cancel
            </Button>
            <Button
              className="bg-pine-700 text-white hover:bg-pine-800"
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
            <DialogTitle>Nhập số tiền</DialogTitle>
            <DialogDescription>Sử dụng bàn phím số để nhập</DialogDescription>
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
              Xong
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
