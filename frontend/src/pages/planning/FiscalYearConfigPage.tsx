import { useInfiniteFiscalYearList } from '@/features/fiscal-year';
import { FiscalYearConfigForm } from '@/features/fiscal-year/components/FiscalYearConfigForm';
import { useTargetedFiscalYear } from '@/features/fiscal-year/hooks/useTargetedFiscalYear';

export default function FiscalYearConfigPage() {
  const { data, isLoading, isError, hasNextPage } = useInfiniteFiscalYearList();
  const { fiscalYearId: targeted } = useTargetedFiscalYear();

  const years = data?.fiscalYearList ?? [];
  // The fiscal year in the URL determines which form displays; defaults to the latest year
  const found = years.find((y) => y.id === targeted);
  // Year to find may be on next page -> await header select pagination
  const waitingForTarget = !!targeted && !found && hasNextPage;
  const selected = waitingForTarget ? undefined : (found ?? years[0]);

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5">
      <div>
        <p className="text-xs text-text-muted">Budget Planning › Fiscal year config</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-text-primary">
          Fiscal year config
        </h1>
      </div>

      {isLoading && <p className="text-sm text-text-muted">Loading fiscal years…</p>}
      {isError && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          Could not load fiscal years.
        </p>
      )}
      {!isLoading && !isError && years.length === 0 && (
        <p className="text-sm text-text-muted">No fiscal years found.</p>
      )}

      {/* key -> reset form state on year switch */}
      {selected && <FiscalYearConfigForm key={selected.id} fiscalYear={selected} />}
    </div>
  );
}
