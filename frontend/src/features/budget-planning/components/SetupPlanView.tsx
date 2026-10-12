import { useState } from 'react';
import { useNavigate } from 'react-router';
import {
  ListFilter,
  Plus,
  CalendarDays,
  ShoppingCart,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { SetupPlan, AnnualPurchaseItem } from '../types';
import { EventRow } from './EventRow';
import { StatusBadge } from './StatusBadge';
import { VndAmount } from './VndAmount';
import { BudgetBreakdownSection } from './BudgetBreakdownSection';

// ─── Events Tab ───────────────────────────────────────────────────────────────

function EventsTab({ plan }: { plan: SetupPlan }) {
  const navigate = useNavigate();
  return (
    <div className="bg-white rounded-lg border border-[#EDF2F7] shadow-sm overflow-hidden">
      {/* Tab toolbar */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#EDF2F7] bg-white">
        <h2 className="text-[14px] font-bold tracking-widest uppercase text-text-primary">
          Events Schedule
        </h2>
        <div className="flex items-center gap-2">
          <button className="flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium text-text-secondary border border-[#E2E8F0] rounded-md hover:bg-[#F7FAFA] transition-colors">
            <ListFilter size={13} />
            Lọc trạng thái
          </button>
          <button
            id="create-event-btn"
            onClick={() => navigate('/planning/events/create')}
            className="flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-semibold text-white bg-[#103633] rounded-md hover:bg-[#164844] transition-colors"
          >
            <Plus size={13} />
            CREATE EVENT
          </button>
        </div>
      </div>

      {/* Table header */}
      <div className="grid grid-cols-[32px_1fr_160px_140px_80px_60px_60px] gap-0 px-4 py-2 bg-[#F7FAFA] border-b border-[#EDF2F7]">
        <span />
        <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">Event Name</span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">Frequency</span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">Dates</span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">Status</span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted text-center">Items</span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted text-right">Actions</span>
      </div>

      {/* Event rows */}
      <div>
        {plan.events.map((event) => (
          <EventRow key={event.id} event={event} />
        ))}
      </div>
    </div>
  );
}

// ─── Annual Purchase Row ──────────────────────────────────────────────────────

function AnnualPurchaseRow({
  item,
  index,
}: {
  item: AnnualPurchaseItem;
  index: number;
}) {
  const hasBreakdown = !!item.breakdown;
  const [breakdownOpen, setBreakdownOpen] = useState(false);

  return (
    <>
      {/* Top-level item row — Image 1 style */}
      <div
        className={cn(
          'grid grid-cols-[2fr_1fr_80px_130px_60px_70px] gap-0 px-5 py-3 border-b border-[#F0F4F4] items-center',
          'hover:bg-[#F7FAFA] transition-colors',
          index % 2 === 0 ? 'bg-white' : 'bg-[#FAFCFC]',
        )}
      >
        {/* Item name — bold, blue link style like screenshot */}
        <button
          className={cn(
            'text-left text-[13px] font-semibold leading-snug transition-colors',
            hasBreakdown
              ? 'text-[#0070BB] hover:underline cursor-pointer'
              : 'text-text-primary cursor-default',
          )}
          onClick={hasBreakdown ? () => setBreakdownOpen((v) => !v) : undefined}
        >
          {item.name}
        </button>

        {/* Category — coloured link style */}
        <span className="text-[13px] text-[#0070BB] font-medium">{item.category}</span>

        {/* Qty */}
        <span className="text-[13px] text-text-secondary text-center font-mono">
          {item.quantity}
        </span>

        {/* Unit price */}
        <span className="text-right">
          <VndAmount amount={item.unitPrice} size="sm" className="text-text-secondary" />
        </span>

        {/* Items count (sub-lines) */}
        <span className="text-center text-[13px] text-text-secondary">
          {item.items ?? '—'}
        </span>

        {/* Actions */}
        <span className="text-right">
          {hasBreakdown ? (
            <button
              className="text-[11px] font-bold text-[#103633] hover:text-[#164844] hover:underline transition-colors uppercase tracking-wider"
              onClick={() => setBreakdownOpen((v) => !v)}
            >
              EDIT
            </button>
          ) : (
            <span className="text-[13px] text-text-muted select-none">—</span>
          )}
        </span>
      </div>

      {/* Inline breakdown section — Image 2 style */}
      {hasBreakdown && breakdownOpen && item.breakdown && (
        <div className="bg-[#F7FAFA] border-b border-[#E2E8F0] px-4 py-3">
          <BudgetBreakdownSection breakdown={item.breakdown} defaultOpen />
        </div>
      )}
    </>
  );
}

// ─── Annual Purchases Tab ─────────────────────────────────────────────────────

function AnnualPurchasesTab({ plan }: { plan: SetupPlan }) {
  const totalBudget = plan.annualPurchases.reduce((acc, item) => acc + item.totalPrice, 0);

  return (
    <div className="flex flex-col gap-4">
      {/* ── Main table card ── */}
      <div className="bg-white rounded-lg border border-[#EDF2F7] shadow-sm overflow-hidden">

        {/* Table header row — Image 1 style */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-[#EDF2F7]">
          <h2 className="text-[13px] font-bold tracking-widest uppercase text-text-primary">
            Annual Equipment
          </h2>
          <span className="text-[11px] font-semibold tracking-wider uppercase text-[#0070BB]">
            Unallocated to Specific Events
          </span>
        </div>

        {/* Column headers */}
        <div className="grid grid-cols-[2fr_1fr_80px_130px_60px_70px] gap-0 px-5 py-2 bg-[#F7FAFA] border-b border-[#EDF2F7]">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">Item Name</span>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">Category</span>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted text-center">QTY</span>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted text-right">Unit Price</span>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted text-center">Items</span>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted text-right">Actions</span>
        </div>

        {/* Purchase rows — each can expand its breakdown */}
        <div>
          {plan.annualPurchases.map((item, idx) => (
            <AnnualPurchaseRow key={item.id} item={item} index={idx} />
          ))}
        </div>

        {/* Total footer row */}
        <div className="grid grid-cols-[2fr_1fr_80px_130px_60px_70px] gap-0 px-5 py-3 bg-[#F7FAFA] border-t border-[#E2E8F0]">
          <span className="col-span-3 text-right text-[11px] font-bold uppercase tracking-wider text-text-secondary pr-4">
            Total Annual Items
          </span>
          <span className="text-right">
            <VndAmount amount={totalBudget} size="md" className="text-text-primary font-bold" />
          </span>
          <span className="col-span-2" />
        </div>

        {/* Add Item button — bottom right like screenshot */}
        <div className="flex justify-end px-5 py-3 bg-white border-t border-[#EDF2F7]">
          <button
            id="add-purchase-btn"
            className="flex items-center gap-1.5 text-[12px] font-semibold text-[#103633] hover:text-[#164844] transition-colors group"
          >
            <span className="w-5 h-5 rounded flex items-center justify-center border border-[#103633] group-hover:bg-[#103633] group-hover:text-white transition-colors">
              <Plus size={11} />
            </span>
            ADD ITEM
          </button>
        </div>
      </div>

      {/* ── Add Breakdown button ── */}
      <div className="flex justify-start">
        <button
          id="add-breakdown-btn"
          className="flex items-center gap-2 px-4 py-2 text-[12px] font-semibold text-[#103633] border border-dashed border-[#103633] rounded-lg hover:bg-[#EEF5F4] transition-colors"
        >
          <Plus size={13} />
          ADD BREAKDOWN
        </button>
      </div>
    </div>
  );
}

// ─── Plan Header Banner ───────────────────────────────────────────────────────

function PlanHeader({ plan }: { plan: SetupPlan }) {
  const deadline = new Date(plan.deadline);
  const formattedDeadline = deadline.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  return (
    <div className="flex items-center justify-between px-4 py-2.5 bg-white border-b border-[#EDF2F7]">
      <div className="flex items-center gap-3">
        <StatusBadge status={plan.status} />
        <div className="flex items-center gap-1.5 text-[12px] text-text-muted">
          <span className="w-1.5 h-1.5 rounded-full bg-red-400 inline-block" />
          <span>
            Hạn nộp:{' '}
            <span className="font-semibold text-text-secondary">{formattedDeadline}</span>
            <span className="text-red-500 ml-1">
              (Còn {plan.daysRemaining} ngày)
            </span>
          </span>
        </div>
      </div>
      <button
        id="submit-plan-btn"
        className="flex items-center gap-2 px-4 py-2 text-[13px] font-bold text-white rounded-md transition-all duration-150 shadow-sm hover:shadow-md"
        style={{
          background: 'linear-gradient(135deg, #103633 0%, #1a5250 100%)',
        }}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
          <polygon points="5 3 19 12 5 21 5 3"/>
        </svg>
        Nộp Kế hoạch cho {plan.submittedTo}
      </button>
    </div>
  );
}

// ─── Tab definitions ──────────────────────────────────────────────────────────

type TabKey = 'events' | 'annual-purchases';

interface Tab {
  key: TabKey;
  label: string;
  count: number;
  icon: React.ReactNode;
}

// ─── Main SetupPlanView ───────────────────────────────────────────────────────

interface Props {
  plan: SetupPlan;
}

export function SetupPlanView({ plan }: Props) {
  const [activeTab, setActiveTab] = useState<TabKey>('events');

  const tabs: Tab[] = [
    {
      key: 'events',
      label: 'Events',
      count: plan.events.length,
      icon: <CalendarDays size={14} />,
    },
    {
      key: 'annual-purchases',
      label: 'Annual Purchases',
      count: plan.annualPurchases.length,
      icon: <ShoppingCart size={14} />,
    },
  ];

  return (
    <div className="flex flex-col gap-0 min-h-0">
      {/* Plan status header */}
      <PlanHeader plan={plan} />

      {/* Tabs */}
      <div className="flex items-center gap-0 border-b border-[#EDF2F7] bg-white px-4">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            id={`tab-${tab.key}`}
            onClick={() => setActiveTab(tab.key)}
            className={cn(
              'flex items-center gap-1.5 px-3 py-2.5 text-[12px] font-semibold border-b-2 transition-all duration-150',
              activeTab === tab.key
                ? 'border-[#103633] text-[#103633]'
                : 'border-transparent text-text-muted hover:text-text-secondary hover:border-[#CBD5E0]',
            )}
          >
            {tab.icon}
            {tab.label}
            <span
              className={cn(
                'rounded-full text-[10px] font-bold px-1.5 py-0.5 min-w-4 text-center leading-none',
                activeTab === tab.key
                  ? 'bg-[#103633] text-white'
                  : 'bg-[#EDF2F7] text-text-muted',
              )}
            >
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="flex-1 p-4 bg-[#F6FAFA] overflow-auto">
        {activeTab === 'events' && <EventsTab plan={plan} />}
        {activeTab === 'annual-purchases' && <AnnualPurchasesTab plan={plan} />}
      </div>
    </div>
  );
}
