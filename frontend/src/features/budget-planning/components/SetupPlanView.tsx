import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router';
import {
  ListFilter,
  Plus,
  CalendarDays,
  MessageSquareText,
  ShoppingCart,
  Truck,
  Check,
  X,
  Trash2,
  Store,
  Pencil,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { SetupPlan, AnnualPurchaseItem } from '../types';
import { EventRow, EVENT_GRID } from './EventRow';
import { PaginationBar } from './PaginationBar';
import type { Pagination, VendorDto } from '../api/api.types';
import type { VendorInput } from '../api/vendors.api';
import { VendorsTab } from './VendorsTab';
import { StatusBadge } from './StatusBadge';
import { VndAmount } from './VndAmount';

// ─── Events Tab ───────────────────────────────────────────────────────────────

function EventsTab({
  plan,
  versionId,
  fiscalYearId,
  pagination,
  onPageChange,
  canCreate,
}: {
  canCreate: boolean;
  plan: SetupPlan;
  versionId?: string;
  fiscalYearId?: string;
  pagination?: Pagination;
  onPageChange?: (page: number) => void;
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
            disabled={!canCreate}
            title={canCreate ? undefined : 'This plan has been submitted and can no longer be edited'}
            onClick={() => {
              const q = new URLSearchParams();
              if (versionId) q.set('versionId', versionId);
              // The header's fiscal year selector reads the same param, so both stay on the plan's year.
              if (fiscalYearId) q.set('fiscalYearId', fiscalYearId);
              navigate(`/planning/events/create?${q.toString()}`);
            }}
            className={cn(
              'flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-semibold text-white rounded-md transition-colors',
              canCreate ? 'bg-[#103633] hover:bg-[#164844] cursor-pointer' : 'bg-[#A0AEC0] cursor-not-allowed',
            )}
          >
            <Plus size={13} />
            CREATE EVENT
          </button>
        </div>
      </div>


      {/* Table header */}
      <div className={`grid ${EVENT_GRID} gap-0 px-4 py-2 bg-[#F7FAFA] border-b border-[#EDF2F7]`}>
        <span />
        <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">Event Name</span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">Frequency</span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">Start Date</span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">End Date</span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted text-right pr-2">Total Budget</span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted text-right">Actions</span>
      </div>

      {/* Event rows */}
      <div>
        {plan.events.map((event) => (
          <EventRow key={event.id} event={event} />
        ))}
      </div>

      {pagination && onPageChange && (
        <PaginationBar pagination={pagination} noun="events" onPageChange={onPageChange} />
      )}
    </div>
  );
}

// ─── Annual Purchase Row ──────────────────────────────────────────────────────

// Grid layout matching BudgetBreakdownView (no DEPEND ON PARTICIPANT)
const AP_GRID = 'grid-cols-[40px_2.4fr_2fr_1.6fr_70px_120px_120px]';

function AnnualPurchaseRow({
  item,
  index,
  vendorName,
  readOnly,
  onDelete,
}: {
  readOnly: boolean;
  item: AnnualPurchaseItem;
  index: number;
  vendorName?: string;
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
        {item.description || '—'}
      </div>

      {/* VENDOR */}
      <div>
        {vendorName ? (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#EDF2F7] text-[11px] font-medium text-[#4A5568] max-w-full truncate shadow-2xs">
            <Store size={12} className="text-[#718096] flex-shrink-0" />
            <span className="truncate">{vendorName}</span>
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
        {!readOnly && (
          <>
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
          </>
        )}
      </div>
    </div>
  );
}

// ─── Annual Purchases Tab ─────────────────────────────────────────────────────

function AnnualPurchasesTab({
  purchases,
  setPurchases,
  vendors,
  readOnly,
  onSaveItem,
  onDeleteItem,
}: {
  readOnly: boolean;
  vendors: VendorDto[];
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
    vendorId: '',
    quantity: 1,
    unitPrice: 1000000,
  });

  const handleSaveNewItem = async () => {
    if (!newItem.name.trim()) return;
    const qty = Math.max(1, Number(newItem.quantity) || 1);
    const price = Math.max(0, Number(newItem.unitPrice) || 0);
    if (onSaveItem) {
      await onSaveItem({
        name: newItem.name.trim(),
        description: newItem.description.trim() || undefined,
        vendorId: newItem.vendorId || undefined,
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
      description: newItem.description.trim() || undefined,
      vendorId: newItem.vendorId || undefined,
    };

    setPurchases((prev) => [...prev, created]);
    setIsAddingItem(false);
    setNewItem({ name: '', category: 'Hardware', description: '', vendorId: '', quantity: 1, unitPrice: 1000000 });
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
              vendorName={vendors.find((v) => v.id === item.vendorId)?.name}
              readOnly={readOnly}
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
        {isAddingItem && !readOnly && (
          <div className={`grid ${AP_GRID} gap-2 px-4 py-3 bg-[#F0F7F6] border-y-2 border-[#103633]/30 items-center text-[12px] animate-in fade-in duration-150`}>
            {/* # */}
            <div className="font-mono text-[11px] text-[#103633] font-bold">
              {String(purchases.length + 1).padStart(2, '0')}
            </div>

            {/* TITLE */}
            <div className="pr-1">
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
            <div className="pr-1">
              <textarea
                rows={2}
                placeholder="Description / operational notes…"
                value={newItem.description}
                onChange={(e) => setNewItem((p) => ({ ...p, description: e.target.value }))}
                className="w-full bg-white rounded border border-[#CBD5E0] px-2 py-1.5 text-[11px] text-[#4A5568] focus:outline-none focus:border-[#103633] resize-none"
              />
            </div>

            {/* VENDOR: picked from the plan's vendor list (Vendors tab) */}
            <div className="flex flex-col gap-1">
              <select
                value={newItem.vendorId}
                onChange={(e) => setNewItem((p) => ({ ...p, vendorId: e.target.value }))}
                className="w-full bg-white rounded border border-[#CBD5E0] px-2 py-1.5 text-[11px] text-[#181c1e] focus:outline-none focus:border-[#103633]"
              >
                <option value="">{vendors.length ? '— No vendor —' : 'No vendors in the plan yet'}</option>
                {vendors.map((v) => (
                  <option key={v.id} value={v.id}>{v.name}</option>
                ))}
              </select>
            </div>

            {/* QTY */}
            <div>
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
            <div>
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
            <div className="flex flex-col items-end gap-1.5">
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
        {!isAddingItem && !readOnly && (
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
  onViewFeedback,
}: {
  plan: SetupPlan;
  onSubmitPlan?: () => void;
  isSubmittingPlan?: boolean;
  onViewFeedback?: () => void;
}) {
  const deadline = new Date(plan.deadline);
  const formattedDeadline = deadline.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  // Submit is only possible once the Chairman published the fiscal year, and only while the plan is a draft.
  const isPublished = plan.fiscalYearStatus === 'PUBLISHED';
  const isDraft = plan.status === 'DRAFT';
  const canSubmit = isPublished && isDraft && !isSubmittingPlan;

  const submitLabel = !isDraft ? 'Plan submitted' : 'Submit Plan';
  const submitHint = !isPublished
    ? 'The Chairman has not published this fiscal year yet'
    : !isDraft
      ? 'This version has already been submitted'
      : undefined;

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

      <div className="flex items-center gap-2">
        <button
          id="view-feedback-btn"
          type="button"
          onClick={onViewFeedback}
          disabled={!plan.hasSubmittedVersion}
          title={plan.hasSubmittedVersion ? undefined : 'Available once the plan has been submitted'}
          className={cn(
            'flex items-center gap-2 px-4 py-2 text-[13px] font-semibold rounded-md border transition-colors',
            plan.hasSubmittedVersion
              ? 'border-[#103633] text-[#103633] hover:bg-[#EEF5F4] cursor-pointer'
              : 'border-[#E2E8F0] text-[#A0AEC0] cursor-not-allowed',
          )}
        >
          <MessageSquareText size={14} />
          View Feedback &amp; Adjustment
        </button>

        <button
          id="submit-plan-btn"
          type="button"
          onClick={onSubmitPlan}
          disabled={!canSubmit}
          title={submitHint}
          className={cn(
            'flex items-center gap-2 px-4 py-2 text-[13px] font-bold text-white rounded-md transition-all duration-150 shadow-sm',
            canSubmit ? 'hover:shadow-md cursor-pointer' : 'opacity-60 cursor-not-allowed',
          )}
          style={{
            background: canSubmit ? 'linear-gradient(135deg, #103633 0%, #1a5250 100%)' : '#718096',
          }}
        >
          {isSubmittingPlan ? (
            <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
          ) : (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <polygon points="5 3 19 12 5 21 5 3" />
            </svg>
          )}
          {submitLabel}
        </button>
      </div>
    </div>
  );
}

// ─── Tab definitions ──────────────────────────────────────────────────────────

type TabKey = 'events' | 'annual-purchases' | 'vendors';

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
  /** Pagination of the events list (server-side). */
  eventsPagination?: Pagination;
  onEventsPageChange?: (page: number) => void;
  /** The plan's vendor list and how to change it (only a DRAFT plan can be edited). */
  vendors?: VendorDto[];
  canEditVendors?: boolean;
  onCreateVendor?: (body: VendorInput) => Promise<boolean>;
  onUpdateVendor?: (id: string, body: VendorInput) => Promise<boolean>;
  onDeleteVendor?: (id: string) => Promise<void>;
}

export function SetupPlanView({
  plan,
  versionId,
  fiscalYearId,
  onSubmitPlan,
  isSubmittingPlan,
  onSaveAnnualPurchase,
  onDeleteAnnualPurchase,
  eventsPagination,
  onEventsPageChange,
  vendors = [],
  canEditVendors = false,
  onCreateVendor,
  onUpdateVendor,
  onDeleteVendor,
}: SetupPlanViewProps) {
  const navigate = useNavigate();
  // Only a draft can be changed: once submitted, nothing can be added, edited or deleted.
  const canEdit = plan.status === 'DRAFT';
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
      count: eventsPagination?.total ?? plan.events.length,
      icon: <CalendarDays size={14} />,
    },
    {
      key: 'annual-purchases',
      label: 'Annual Purchases',
      count: annualPurchases.length,
      icon: <ShoppingCart size={14} />,
    },
    {
      key: 'vendors',
      label: 'Vendors',
      count: vendors.length,
      icon: <Truck size={14} />,
    },
  ];

  return (
    <div className="flex flex-col gap-0 min-h-0">
      {/* Plan status header */}
      <PlanHeader
        plan={plan}
        onSubmitPlan={onSubmitPlan}
        isSubmittingPlan={isSubmittingPlan}
        onViewFeedback={() => navigate(`/planning/feedback${fiscalYearId ? `?fiscalYearId=${fiscalYearId}` : ''}`)}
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
            pagination={eventsPagination}
            onPageChange={onEventsPageChange}
            canCreate={canEdit}
          />
        )}
        {activeTab === 'annual-purchases' && (
          <AnnualPurchasesTab
            readOnly={!canEdit}
            vendors={vendors}
            purchases={annualPurchases}
            setPurchases={setAnnualPurchases}
            onSaveItem={onSaveAnnualPurchase}
            onDeleteItem={onDeleteAnnualPurchase}
          />
        )}
        {activeTab === 'vendors' && (
          <VendorsTab
            vendors={vendors}
            editable={canEditVendors && canEdit}
            onCreate={onCreateVendor ?? (async () => false)}
            onUpdate={onUpdateVendor ?? (async () => false)}
            onDelete={onDeleteVendor ?? (async () => undefined)}
          />
        )}
      </div>
    </div>
  );
}
