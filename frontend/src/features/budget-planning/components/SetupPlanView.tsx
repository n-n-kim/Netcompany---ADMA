import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router';
import {
  ListFilter,
  Plus,
  CalendarDays,
  ShoppingCart,
  Check,
  X,
  Trash2,
  Store,
  Pencil,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { SetupPlan, AnnualPurchaseItem } from '../types';
import { EventRow } from './EventRow';
import { StatusBadge } from './StatusBadge';
import { VndAmount } from './VndAmount';

// ─── Events Tab ───────────────────────────────────────────────────────────────

function EventsTab({
  plan,
  versionId,
  fiscalYearId,
}: {
  plan: SetupPlan;
  versionId?: string;
  fiscalYearId?: string;
}) {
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
            Filter Status
          </button>
          <button
            id="create-event-btn"
            onClick={() => {
              const q = new URLSearchParams();
              if (versionId) q.set('versionId', versionId);
              if (fiscalYearId) q.set('fiscalYearId', fiscalYearId);
              navigate(`/planning/events/create?${q.toString()}`);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-semibold text-white bg-[#103633] rounded-md hover:bg-[#164844] transition-colors cursor-pointer"
          >
            <Plus size={13} />
            CREATE EVENT
          </button>
        </div>
      </div>


      {/* Table header */}
      <div className="grid grid-cols-[32px_1fr_160px_140px_60px_60px] gap-0 px-4 py-2 bg-[#F7FAFA] border-b border-[#EDF2F7]">
        <span />
        <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">Event Name</span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">Frequency</span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">Dates</span>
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

// Grid layout matching BudgetBreakdownView (no DEPEND ON PARTICIPANT)
const AP_GRID = 'grid-cols-[40px_2.4fr_2fr_1.6fr_70px_120px_120px]';

function AnnualPurchaseRow({
  item,
  index,
  onDelete,
}: {
  item: AnnualPurchaseItem;
  index: number;
  onDelete: (id: string) => void;
}) {
  return (
    <div
      className={cn(
        `grid ${AP_GRID} gap-2 px-4 py-3 border-b border-[#F1F5F5] items-center group`,
        'hover:bg-[#F9FCFC] transition-colors bg-white text-[12px] text-[#181c1e]',
      )}
    >
      {/* # */}
      <div className="font-mono text-[11px] text-[#718096]">
        {String(index + 1).padStart(2, '0')}
      </div>

      {/* TITLE + category as subtitle */}
      <div className="pr-2">
        <div className="font-bold text-[13px] text-[#181c1e] leading-snug">{item.name}</div>
        <div className="text-[11px] text-[#718096] leading-tight mt-0.5">{item.category}</div>
      </div>

      {/* DESCRIPTION */}
      <div className="text-[#4A5568] text-[12px] leading-relaxed pr-2">
        {(item as any).description || '—'}
      </div>

      {/* VENDOR */}
      <div>
        {(item as any).vendor ? (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#EDF2F7] text-[11px] font-medium text-[#4A5568] max-w-full truncate shadow-2xs">
            <Store size={12} className="text-[#718096] flex-shrink-0" />
            <span className="truncate">{(item as any).vendor}</span>
          </span>
        ) : (
          <span className="text-[#A0AEC0] text-[11px]">—</span>
        )}
      </div>

      {/* QTY */}
      <div className="text-center font-bold text-[13px]">
        {item.quantity.toLocaleString('vi-VN')}
      </div>

      {/* UNIT PRICE */}
      <div className="text-right font-medium text-[13px]">
        {item.unitPrice.toLocaleString('vi-VN')}
      </div>

      {/* TOTAL + edit + delete on hover */}
      <div className="text-right font-bold text-[13px] flex items-center justify-end gap-1">
        <span>{item.totalPrice.toLocaleString('vi-VN')}</span>
        <button
          type="button"
          className="opacity-0 group-hover:opacity-100 p-1 text-[#718096] hover:text-[#103633] rounded transition-all"
          title="Edit item"
        >
          <Pencil size={12} />
        </button>
        <button
          type="button"
          onClick={() => onDelete(item.id)}
          className="opacity-0 group-hover:opacity-100 p-1 text-[#A0AEC0] hover:text-red-500 rounded transition-all"
          title="Delete item"
        >
          <Trash2 size={12} />
        </button>
      </div>
    </div>
  );
}

// ─── Annual Purchases Tab ─────────────────────────────────────────────────────

const AVAILABLE_VENDORS = [
  'District Sports Complex',
  'SoundWave AV Pro',
  'Ky Nguyen Studio',
  'The Grand Palace Dining',
  'Pioneer Pro Audio VN',
  'HazeFX Global',
  'VietPro Uniforms',
];

function AnnualPurchasesTab({
  purchases,
  setPurchases,
  onSaveItem,
  onDeleteItem,
}: {
  purchases: AnnualPurchaseItem[];
  setPurchases: React.Dispatch<React.SetStateAction<AnnualPurchaseItem[]>>;
  onSaveItem?: (item: any) => Promise<void>;
  onDeleteItem?: (id: string) => Promise<void>;
}) {
  const totalBudget = purchases.reduce((acc, item) => acc + item.totalPrice, 0);

  // ── Inline Add Item State ──
  const [isAddingItem, setIsAddingItem] = useState(false);
  const [newItem, setNewItem] = useState({
    name: '',
    category: 'Hardware',
    description: '',
    vendor: AVAILABLE_VENDORS[0],
    customVendor: '',
    quantity: 1,
    unitPrice: 1000000,
  });

  const handleSaveNewItem = async () => {
    if (!newItem.name.trim()) return;
    const qty = Math.max(1, Number(newItem.quantity) || 1);
    const price = Math.max(0, Number(newItem.unitPrice) || 0);
    const vendorToUse = newItem.customVendor.trim()
      ? newItem.customVendor.trim()
      : newItem.vendor === 'custom' ? 'Custom Vendor' : newItem.vendor;

    if (onSaveItem) {
      await onSaveItem({
        name: newItem.name.trim(),
        description: newItem.description.trim() || undefined,
        quantity: qty,
        unitPrice: price,
      });
    }

    const created: AnnualPurchaseItem = {
      id: `ap-${Date.now()}`,
      name: newItem.name.trim(),
      category: newItem.category,
      quantity: qty,
      unitPrice: price,
      totalPrice: qty * price,
      items: undefined,
      status: 'PLANNED',
      ...(newItem.description.trim() ? { description: newItem.description.trim() } as any : {}),
      ...(vendorToUse ? { vendor: vendorToUse } as any : {}),
    };

    setPurchases((prev) => [...prev, created]);
    setIsAddingItem(false);
    setNewItem({ name: '', category: 'Hardware', description: '', vendor: AVAILABLE_VENDORS[0], customVendor: '', quantity: 1, unitPrice: 1000000 });
  };

  const handleDeleteItem = async (id: string) => {
    if (onDeleteItem) {
      await onDeleteItem(id);
    }
    setPurchases((prev) => prev.filter((p) => p.id !== id));
  };



  return (
    <div className="flex flex-col gap-4">
      {/* ── Main table card ── */}
      <div className="bg-white rounded-lg border border-[#EDF2F7] shadow-sm overflow-hidden">

        {/* Table header row */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-[#EDF2F7]">
          <h2 className="text-[13px] font-bold tracking-widest uppercase text-text-primary">
            Annual Equipment
          </h2>
          <span className="text-[11px] font-semibold tracking-wider uppercase text-[#0070BB]">
            Unallocated to Specific Events
          </span>
        </div>

        {/* Column headers — matching BudgetBreakdownView layout */}
        <div className={`grid ${AP_GRID} gap-2 px-4 py-2.5 bg-white border-b border-[#EDF2F7] text-[#718096] text-[10px] font-bold uppercase tracking-wider items-center`}>
          <div>#</div>
          <div>TITLE</div>
          <div>DESCRIPTION</div>
          <div>VENDOR</div>
          <div className="text-center">QTY</div>
          <div className="text-right">UNIT PRICE</div>
          <div className="text-right">TOTAL</div>
        </div>

        {/* Purchase rows */}
        <div className="divide-y divide-[#F1F5F5]">
          {purchases.map((item, idx) => (
            <AnnualPurchaseRow
              key={item.id}
              item={item}
              index={idx}
              onDelete={handleDeleteItem}
            />
          ))}
          {purchases.length === 0 && (
            <div className="py-8 text-center text-[12px] text-[#A0AEC0] italic bg-[#FAFCFC]">
              No items yet. Click "+ Add line item" below to add.
            </div>
          )}
        </div>

        {/* Inline Add Item Row — matching BudgetBreakdownView inline input row */}
        {isAddingItem && (
          <div className={`grid ${AP_GRID} gap-2 px-4 py-3 bg-[#F0F7F6] border-y-2 border-[#103633]/30 items-start text-[12px] animate-in fade-in duration-150`}>
            {/* # */}
            <div className="font-mono text-[11px] text-[#103633] font-bold pt-2">
              {String(purchases.length + 1).padStart(2, '0')}
            </div>

            {/* TITLE */}
            <div className="pr-1 pt-0.5">
              <input
                autoFocus
                type="text"
                placeholder="Item Title *"
                value={newItem.name}
                onChange={(e) => setNewItem((p) => ({ ...p, name: e.target.value }))}
                className="w-full bg-white rounded border border-[#CBD5E0] px-2.5 py-1.5 text-[12px] font-semibold text-[#181c1e] focus:outline-none focus:border-[#103633] focus:ring-1 focus:ring-[#103633]"
              />
            </div>

            {/* DESCRIPTION */}
            <div className="pr-1 pt-0.5">
              <textarea
                rows={2}
                placeholder="Description / operational notes…"
                value={newItem.description}
                onChange={(e) => setNewItem((p) => ({ ...p, description: e.target.value }))}
                className="w-full bg-white rounded border border-[#CBD5E0] px-2 py-1.5 text-[11px] text-[#4A5568] focus:outline-none focus:border-[#103633] resize-none"
              />
            </div>

            {/* VENDOR */}
            <div className="flex flex-col gap-1">
              <select
                value={newItem.vendor}
                onChange={(e) => setNewItem((p) => ({ ...p, vendor: e.target.value }))}
                className="w-full bg-white rounded border border-[#CBD5E0] px-2 py-1.5 text-[11px] text-[#181c1e] focus:outline-none focus:border-[#103633]"
              >
                {AVAILABLE_VENDORS.map((v) => (
                  <option key={v} value={v}>{v}</option>
                ))}
                <option value="custom">+ Other Vendor…</option>
              </select>
              {newItem.vendor === 'custom' && (
                <input
                  type="text"
                  placeholder="New vendor name…"
                  value={newItem.customVendor}
                  onChange={(e) => setNewItem((p) => ({ ...p, customVendor: e.target.value }))}
                  className="w-full bg-white rounded border border-[#CBD5E0] px-2 py-1 text-[11px] text-[#181c1e] focus:outline-none focus:border-[#103633]"
                />
              )}
            </div>

            {/* QTY */}
            <div className="pt-1">
              <input
                type="number"
                min={1}
                value={newItem.quantity}
                onChange={(e) => setNewItem((p) => ({ ...p, quantity: Math.max(1, Number(e.target.value)) }))}
                className="w-full rounded border bg-white border-[#CBD5E0] text-[#181c1e] px-1.5 py-1.5 text-center text-[12px] font-bold focus:outline-none focus:border-[#103633]"
                placeholder="Qty"
              />
            </div>

            {/* UNIT PRICE */}
            <div className="pt-1">
              <input
                type="number"
                min={0}
                step={50000}
                value={newItem.unitPrice}
                onChange={(e) => setNewItem((p) => ({ ...p, unitPrice: Math.max(0, Number(e.target.value)) }))}
                className="w-full bg-white rounded border border-[#CBD5E0] px-1.5 py-1.5 text-right text-[12px] text-[#181c1e] focus:outline-none focus:border-[#103633]"
                placeholder="Unit price"
              />
            </div>

            {/* TOTAL + Save/Cancel */}
            <div className="flex flex-col items-end pt-1 gap-1.5">
              <div className="font-extrabold text-[12px] text-[#103633] text-right">
                {((Number(newItem.quantity) || 1) * (Number(newItem.unitPrice) || 0)).toLocaleString('vi-VN')}
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setIsAddingItem(false)}
                  className="p-1 rounded text-[#718096] hover:text-[#181c1e] hover:bg-white text-[11px] font-medium"
                  title="Cancel"
                >
                  <X size={14} />
                </button>
                <button
                  type="button"
                  onClick={handleSaveNewItem}
                  disabled={!newItem.name.trim()}
                  className={cn(
                    'flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold text-white rounded transition-colors shadow-2xs',
                    newItem.name.trim() ? 'bg-[#103633] hover:bg-[#164844] cursor-pointer' : 'bg-[#A0AEC0] cursor-not-allowed'
                  )}
                >
                  <Check size={12} strokeWidth={2.5} />
                  Save
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Total footer row */}
        <div className={`grid ${AP_GRID} gap-2 px-4 py-3 bg-[#F7FAFA] border-t border-[#E2E8F0]`}>
          <span className="col-span-5 text-right text-[11px] font-bold uppercase tracking-wider text-text-secondary pr-2">
            Total Annual Items
          </span>
          <span className="text-right">
            <VndAmount amount={totalBudget} size="md" className="text-text-primary font-bold" />
          </span>
          <span />
        </div>

        {/* Add line item button — matching BudgetBreakdownView style */}
        {!isAddingItem && (
          <div className="px-4 py-2.5 bg-white border-t border-[#F0F4F4]">
            <button
              type="button"
              id="add-purchase-btn"
              onClick={() => setIsAddingItem(true)}
              className="flex items-center gap-1.5 text-[12px] font-semibold text-[#103633] hover:text-[#164844] transition-colors group"
            >
              <span className="w-5 h-5 rounded flex items-center justify-center border border-[#103633] group-hover:bg-[#103633] group-hover:text-white transition-colors">
                <Plus size={11} />
              </span>
              + Add line item
            </button>
          </div>
        )}
      </div>

    </div>
  );
}

// ─── Plan Header Banner ───────────────────────────────────────────────────────

function PlanHeader({
  plan,
  onSubmitPlan,
  isSubmittingPlan,
}: {
  plan: SetupPlan;
  onSubmitPlan?: () => void;
  isSubmittingPlan?: boolean;
}) {
  const deadline = new Date(plan.deadline);
  const formattedDeadline = deadline.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  const isSubmittedOrApproved = plan.status === 'SUBMITTED' || plan.status === 'APPROVED';

  return (
    <div className="flex items-center justify-between px-4 py-2.5 bg-white border-b border-[#EDF2F7]">
      <div className="flex items-center gap-3">
        <StatusBadge status={plan.status} />
        <div className="flex items-center gap-1.5 text-[12px] text-text-muted">
          <span className="w-1.5 h-1.5 rounded-full bg-red-400 inline-block" />
          <span>
            Deadline:{' '}
            <span className="font-semibold text-text-secondary">{formattedDeadline}</span>
            <span className="text-red-500 ml-1">
              ({plan.daysRemaining} days left)
            </span>
          </span>
        </div>
      </div>
      <button
        id="submit-plan-btn"
        onClick={onSubmitPlan}
        disabled={isSubmittingPlan || isSubmittedOrApproved}
        className={cn(
          "flex items-center gap-2 px-4 py-2 text-[13px] font-bold text-white rounded-md transition-all duration-150 shadow-sm hover:shadow-md cursor-pointer",
          (isSubmittingPlan || isSubmittedOrApproved) && "opacity-60 cursor-not-allowed hover:shadow-none"
        )}
        style={{
          background: isSubmittedOrApproved ? '#718096' : 'linear-gradient(135deg, #103633 0%, #1a5250 100%)',
        }}
      >
        {isSubmittingPlan ? (
          <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
        ) : (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <polygon points="5 3 19 12 5 21 5 3" />
          </svg>
        )}
        {isSubmittedOrApproved ? 'Plan submitted' : `Submit Plan to ${plan.submittedTo || 'BOD'}`}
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

export interface SetupPlanViewProps {
  plan: SetupPlan;
  versionId?: string;
  fiscalYearId?: string;
  onSubmitPlan?: () => void;
  isSubmittingPlan?: boolean;
  onSaveAnnualPurchase?: (item: any) => Promise<void>;
  onDeleteAnnualPurchase?: (id: string) => Promise<void>;
}

export function SetupPlanView({
  plan,
  versionId,
  fiscalYearId,
  onSubmitPlan,
  isSubmittingPlan,
  onSaveAnnualPurchase,
  onDeleteAnnualPurchase,
}: SetupPlanViewProps) {
  const [activeTab, setActiveTab] = useState<TabKey>('events');
  const [annualPurchases, setAnnualPurchases] = useState<AnnualPurchaseItem[]>(plan.annualPurchases);

  // Sync when plan prop changes
  useEffect(() => {
    setAnnualPurchases(plan.annualPurchases);
  }, [plan.annualPurchases]);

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
      count: annualPurchases.length,
      icon: <ShoppingCart size={14} />,
    },
  ];

  return (
    <div className="flex flex-col gap-0 min-h-0">
      {/* Plan status header */}
      <PlanHeader
        plan={plan}
        onSubmitPlan={onSubmitPlan}
        isSubmittingPlan={isSubmittingPlan}
      />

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
        {activeTab === 'events' && (
          <EventsTab
            plan={plan}
            versionId={versionId}
            fiscalYearId={fiscalYearId}
          />
        )}
        {activeTab === 'annual-purchases' && (
          <AnnualPurchasesTab
            purchases={annualPurchases}
            setPurchases={setAnnualPurchases}
            onSaveItem={onSaveAnnualPurchase}
            onDeleteItem={onDeleteAnnualPurchase}
          />
        )}
      </div>
    </div>
  );
}
