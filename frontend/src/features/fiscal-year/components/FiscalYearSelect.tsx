import { useEffect, useState } from 'react';
import { CalendarRange, ChevronDown, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useInfiniteFiscalYearList } from '@/features/fiscal-year/hooks/useFiscalYear';
import { useTargetedFiscalYear } from '@/features/fiscal-year/hooks/useTargetedFiscalYear';

const label = (y: { year: number; status: string }) => `Fiscal Year ${y.year} - ${y.status}`;

/** Select năm tài chính, lazy load khi cuộn tới cuối danh sách. */
export function FiscalYearSelect() {
  const [open, setOpen] = useState(false);
  const { data, isLoading, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useInfiniteFiscalYearList();
  const { targetedFiscalYear: targeted, setTargetedFiscalYear: setTargeted } =
    useTargetedFiscalYear();

  const list = data?.fiscalYearList ?? [];
  const current = list.find((y) => y.year === targeted) ?? list[0];

  // Năm trên URL nằm ở trang sau → tải tiếp cho tới khi thấy
  useEffect(() => {
    if (targeted && !list.some((y) => y.year === targeted) && hasNextPage && !isFetchingNextPage) {
      fetchNextPage();
    }
  }, [targeted, list, hasNextPage, isFetchingNextPage, fetchNextPage]);

  const onScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 24 && hasNextPage && !isFetchingNextPage) {
      fetchNextPage();
    }
  };

  return (
    <div className="relative hidden sm:block">
      <button
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={cn(
          'flex items-center gap-1.5 h-[34px] px-3 rounded-md',
          'bg-surface-canvas border border-border-default',
          'text-[12px] font-semibold text-primary tracking-[0.01em] whitespace-nowrap',
          'transition-all duration-150 cursor-pointer',
          'hover:bg-priority-low-bg hover:border-primary',
        )}
      >
        <CalendarRange size={13} />
        <span>{current ? label(current) : isLoading ? 'LOADING...' : 'No fiscal year'}</span>
        <ChevronDown size={12} className={cn('opacity-60 transition-transform', open && 'rotate-180')} />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div
            role="listbox"
            onScroll={onScroll}
            className={cn(
              'absolute right-0 top-[calc(100%+6px)] z-50 min-w-[240px] max-h-[220px] overflow-y-auto',
              'bg-white border border-border-default rounded-md p-1',
              'shadow-[0_4px_12px_rgba(16,54,51,0.12),0_1px_3px_rgba(16,54,51,0.08)]',
            )}
          >
            {list.map((y) => {
              const active = y.year === current?.year;
              return (
                <button
                  key={y.id}
                  role="option"
                  aria-selected={active}
                  onClick={() => {
                    setTargeted(y.year);
                    setOpen(false);
                  }}
                  className={cn(
                    'relative w-full px-2.5 py-2 rounded-[4px] text-[13px] text-left whitespace-nowrap',
                    'border-none cursor-pointer transition-colors',
                    active
                      ? 'bg-pine-50 text-pine-700 font-semibold before:absolute before:left-0 before:top-1.5 before:bottom-1.5 before:w-[3px] before:rounded-full before:bg-pine-700'
                      : 'bg-transparent text-text-secondary hover:bg-surface-canvas',
                  )}
                >
                  {label(y)}
                </button>
              );
            })}
            {isFetchingNextPage && (
              <div className="flex justify-center py-2 text-text-muted">
                <Loader2 size={14} className="animate-spin" />
              </div>
            )}
            {!hasNextPage && list.length > 0 && (
              <p className="px-2.5 py-1.5 text-[11px] text-text-muted">No more fiscal years</p>
            )}
          </div>
        </>
      )}
    </div>
  );
}
