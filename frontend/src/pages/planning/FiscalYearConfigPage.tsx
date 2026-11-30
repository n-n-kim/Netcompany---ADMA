import { FiscalYearConfig } from '@/features/fiscal-year';
import { Breadcrumbs } from '@/components/common/kit';

export default function FiscalYearConfigPage() {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5">
      <div>
        <Breadcrumbs items={[{ label: 'Budget Planning' }, { label: 'Fiscal Year Config' }]} />
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-text-primary">Fiscal year config</h1>
      </div>
      <FiscalYearConfig />
    </div>
  );
}
