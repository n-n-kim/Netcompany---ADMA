import { FiscalYearConfig } from '@/features/fiscal-year';

export default function FiscalYearConfigPage() {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5">
      <div>
        <p className="text-xs text-text-muted">Budget Planning › Fiscal year config</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-text-primary">Fiscal year config</h1>
      </div>
      <FiscalYearConfig />
    </div>
  );
}
