import { useState } from 'react';
import { Plus } from 'lucide-react';
import { SetupPlanView } from '@/features/budget-planning/components/SetupPlanView';
import { MOCK_SETUP_PLAN } from '@/features/budget-planning/mockData';

type View = 'list' | 'create';

export default function BudgetPlanningPage() {


  // ── List view ──────────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col gap-4 -m-6 min-h-[calc(100vh-56px)]">
      {/* Page title bar */}
      <div className="px-6 pt-5 pb-3 bg-white border-b border-[#EDF2F7]">
        <p className="text-[11px] text-text-muted tracking-wide">
          Budget Planning › Setup Plan
        </p>
        <div className="flex items-end justify-between mt-1">
          <h1 className="text-[22px] font-bold tracking-tight text-text-primary">
            Setup Plan{' '}
          </h1>
        </div>
      </div>

      {/* Main content */}
      <SetupPlanView plan={MOCK_SETUP_PLAN} />
    </div>
  );
}
