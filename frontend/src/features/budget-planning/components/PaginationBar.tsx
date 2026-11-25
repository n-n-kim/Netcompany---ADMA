import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Pagination } from '@/types/planning';

/** Page numbers to show: first, last, and a window around the current page, with gaps as null. */
function pageWindow(page: number, totalPages: number): Array<number | null> {
  const wanted = new Set([1, totalPages, page - 1, page, page + 1]);
  const pages = [...wanted].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
  const out: Array<number | null> = [];
  pages.forEach((p, i) => {
    if (i > 0 && p - pages[i - 1] > 1) out.push(null);
    out.push(p);
  });
  return out;
}

export function PaginationBar({
  pagination,
  noun,
  onPageChange,
}: {
  pagination: Pagination;
  /** What is being counted, e.g. "events". */
  noun: string;
  onPageChange: (page: number) => void;
}) {
  const { page, limit, total, totalPages } = pagination;
  if (total === 0) return null;

  const from = (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);

  const button = 'min-w-8 h-8 px-2 rounded-md text-[12px] font-medium border transition-colors';

  return (
    <div className="flex items-center justify-between px-4 py-3 border-t border-[#EDF2F7] bg-white">
      <p className="text-[12px] text-text-muted">
        Showing <span className="font-semibold text-text-secondary">{from}–{to}</span> of{' '}
        <span className="font-semibold text-text-secondary">{total}</span> {noun}
      </p>

      {totalPages > 1 && (
        <nav className="flex items-center gap-1" aria-label="Pagination">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            className={cn(button, 'border-[#E2E8F0] text-text-secondary hover:bg-[#F7FAFA] disabled:opacity-40 disabled:cursor-not-allowed')}
            aria-label="Previous page"
          >
            <ChevronLeft size={14} className="mx-auto" />
          </button>

          {pageWindow(page, totalPages).map((p, i) =>
            p === null ? (
              <span key={`gap-${i}`} className="px-1 text-text-muted">…</span>
            ) : (
              <button
                key={p}
                type="button"
                onClick={() => onPageChange(p)}
                aria-current={p === page ? 'page' : undefined}
                className={cn(
                  button,
                  p === page
                    ? 'bg-[#103633] border-[#103633] text-white'
                    : 'border-[#E2E8F0] text-text-secondary hover:bg-[#F7FAFA]',
                )}
              >
                {p}
              </button>
            ),
          )}

          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            className={cn(button, 'border-[#E2E8F0] text-text-secondary hover:bg-[#F7FAFA] disabled:opacity-40 disabled:cursor-not-allowed')}
            aria-label="Next page"
          >
            <ChevronRight size={14} className="mx-auto" />
          </button>
        </nav>
      )}
    </div>
  );
}
