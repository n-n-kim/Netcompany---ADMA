import { useState } from 'react';
import { useNavigate } from 'react-router';
import {
  ListFilter,
  Plus,
  CalendarDays,
  MessageSquareText,
  ShoppingCart,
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
import type { Pagination, Vendor } from '@/types/planning';
import { StatusBadge } from './StatusBadge';
import { VndAmount } from './VndAmount';
import { VendorSelect } from './VendorSelect';

// ─── Events Tab ───────────────────────────────────────────────────────────────

function EventsTab({
  plan,
  pagination,
  onPageChange,
  canCreate,
}: {
  canCreate: boolean;
  plan: SetupPlan;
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
          <button
            id="create-event-btn"
            disabled={!canCreate}
            title={canCreate ? undefined : 'The plan is waiting for the Chairman and cannot be edited now'}
            onClick={() => navigate('/planning/events/create')}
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
        <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">Participants</span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">Occurrences</span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">Start Date</span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">End Date</span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">Status</span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted text-right pr-2">Total Budget</span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted text-right">Actions</span>
      </div>

      {/* Event rows */}
      <div>
        {plan.events.map((event) => (
          <EventRow key={event.id} event={event} />
        ))}
        {plan.events.length === 0 && (
          <div className="py-10 text-center text-[12px] text-[#A0AEC0] italic bg-[#FAFCFC]">
            No events yet. Click &quot;CREATE EVENT&quot; to plan the first one.
          </div>
        )}
      </div>

      {pagination && onPageChange && (
        <PaginationBar pagination={pagination} noun="events" onPageChange={onPageChange} />
      )}
    </div>
  );
}

// ─── Annual Purchase Row ──────────────────────────────────────────────────────

// Grid layout matching BudgetBreakdownView (no DEPEND ON PARTICIPANT)
const AP_GRID = 'grid-cols-[36px_minmax(140px,1.5fr)_minmax(140px,1.6fr)_minmax(180px,1.3fr)_80px_120px_190px]';
const AP_FIELD =
  'w-full h-8 bg-white rounded border border-[#CBD5E0] px-2.5 text-[12px] text-[#181c1e] focus:outline-none focus:border-[#103633] focus:ring-1 focus:ring-[#103633]';

function AnnualPurchaseRow({
  item,
  index,
  vendorName,
  readOnly,
  onEdit,
  onDelete,
}: {
  readOnly: boolean;
  item: AnnualPurchaseItem;
  index: number;
  vendorName?: string;
  onEdit: (item: AnnualPurchaseItem) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <div
      className={cn(
        `grid ${AP_GRID} gap-3 px-4 min-h-[56px] py-2 border-b border-[#F1F5F5] items-center group`,
        'hover:bg-[#F9FCFC] transition-colors bg-white text-[12px] text-[#181c1e]',
      )}
    >
      {/* # */}
      <div className="font-mono text-[11px] text-[#718096]">
        {String(index + 1).padStart(2, '0')}
      </div>

      {/* TITLE + category as subtitle */}
      <div className="min-w-0">
        <div className="font-bold text-[13px] text-[#181c1e] leading-snug truncate" title={item.name}>{item.name}</div>
        <div className="text-[11px] text-[#718096] leading-tight mt-0.5">{item.category}</div>
      </div>

      {/* DESCRIPTION */}
      <div className="text-[#4A5568] text-[12px] leading-snug line-clamp-2">{item.description || '—'}</div>

      {/* VENDOR */}
      <div>
        {vendorName ? (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#EDF2F7] text-[11px] font-medium text-[#4A5568] max-w-full">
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

      {/* TOTAL + edit + delete */}
      <div className="flex items-center justify-end gap-1">
        <span className="font-bold text-[13px] mr-1">{item.totalPrice.toLocaleString('vi-VN')}</span>
        {!readOnly && (
          <>
            <button
              type="button"
              onClick={() => onEdit(item)}
              className="p-1.5 rounded text-[#718096] hover:text-[#103633] hover:bg-[#EEF5F4]"
              title="Edit item"
            >
              <Pencil size={13} />
            </button>
            <button
              type="button"
              onClick={() => onDelete(item.id)}
              className="p-1.5 rounded text-[#A0AEC0] hover:text-red-500 hover:bg-red-50"
              title="Delete item"
            >
              <Trash2 size={13} />
            </button>
          </>
        )}
      </div>
    </div>
  );
}

// ─── Annual Purchases Tab ─────────────────────────────────────────────────────

export interface AnnualPurchaseInput {
  id?: string;
  name: string;
  description?: string;
  vendorId?: string;
  quantity: number;
  unitPrice: number;
}

const EMPTY_PURCHASE = { name: '', description: '', vendorId: '', quantity: 1, unitPrice: 1000000 };

const AP_PAGE_SIZE = 10;

function AnnualPurchasesTab({
  purchases,
  vendors,
  readOnly,
  onSaveItem,
  onDeleteItem,
}: {
  readOnly: boolean;
  vendors: Vendor[];
  purchases: AnnualPurchaseItem[];
  onSaveItem?: (item: AnnualPurchaseInput) => Promise<void>;
  onDeleteItem?: (id: string) => Promise<void>;
}) {
  const totalBudget = purchases.reduce((acc, item) => acc + item.totalPrice, 0);

  // Paged on the client: the plan's annual items are loaded once for the totals anyway.
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(purchases.length / AP_PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = purchases.slice((currentPage - 1) * AP_PAGE_SIZE, currentPage * AP_PAGE_SIZE);

  // ── Inline form: null = closed, 'new' = adding, otherwise the id of the item being edited ──
  const [formFor, setFormFor] = useState<string | null>(null);
  const isAddingItem = formFor !== null;
  const setIsAddingItem = (open: boolean) => {
    if (open) {
      setFormFor('new');
      setNewItem(EMPTY_PURCHASE);
    } else setFormFor(null);
  };
  const [newItem, setNewItem] = useState(EMPTY_PURCHASE);
  const [saving, setSaving] = useState(false);

  const handleEditItem = (item: AnnualPurchaseItem) => {
    setFormFor(item.id);
    setNewItem({
      name: item.name,
      description: item.description ?? '',
      vendorId: item.vendorId ?? '',
      quantity: item.quantity,
      unitPrice: item.unitPrice,
    });
  };

  const handleSaveNewItem = async () => {
    if (!newItem.name.trim() || saving) return;
    setSaving(true);
    try {
      await onSaveItem?.({
        id: formFor === 'new' ? undefined : formFor ?? undefined,
        name: newItem.name.trim(),
        description: newItem.description.trim() || undefined,
        vendorId: newItem.vendorId || undefined,
        quantity: Math.max(1, Number(newItem.quantity) || 1),
        unitPrice: Math.max(0, Number(newItem.unitPrice) || 0),
      });
      setFormFor(null);
    } catch {
      // the error toast is shown by the page; keep the form open
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteItem = async (id: string) => {
    await onDeleteItem?.(id);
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
        <div className={`grid ${AP_GRID} gap-3 px-4 py-2.5 bg-white border-b border-[#EDF2F7] text-[#718096] text-[10px] font-bold uppercase tracking-wider items-center`}>
          <div>#</div>
          <div>TITLE</div>
          <div>DESCRIPTION</div>
          <div>VENDOR</div>
          <div className="text-center">QTY</div>
          <div className="text-right">UNIT PRICE</div>
          <div className="text-right pr-16">TOTAL</div>
        </div>

        {/* Purchase rows */}
        <div className="divide-y divide-[#F1F5F5]">
          {pageItems.filter((item) => item.id !== formFor).map((item, idx) => (
            <AnnualPurchaseRow
              key={item.id}
              item={item}
              index={(currentPage - 1) * AP_PAGE_SIZE + idx}
              vendorName={vendors.find((v) => v.id === item.vendorId)?.name}
              readOnly={readOnly}
              onEdit={handleEditItem}
              onDelete={handleDeleteItem}
            />
          ))}
          {purchases.length === 0 && (
            <div className="py-8 text-center text-[12px] text-[#A0AEC0] italic bg-[#FAFCFC]">
              No items yet. Click "+ Add line item" below to add.
            </div>
          )}
        </div>
        {purchases.length > 0 && (
          <PaginationBar
            pagination={{ page: currentPage, limit: AP_PAGE_SIZE, total: purchases.length, totalPages }}
            noun="items"
            onPageChange={setPage}
          />
        )}

        {/* Inline Add Item Row — matching BudgetBreakdownView inline input row */}
        {isAddingItem && !readOnly && (
          <div className={`grid ${AP_GRID} gap-3 px-4 py-3 bg-[#F0F7F6] border-y-2 border-[#103633]/30 items-center text-[12px]`}>
            <div className="font-mono text-[11px] text-[#103633] font-bold">
              {formFor === 'new' ? String(purchases.length + 1).padStart(2, '0') : '·'}
            </div>
            <input
              autoFocus
              type="text"
              placeholder="Item title *"
              value={newItem.name}
              onChange={(e) => setNewItem((p) => ({ ...p, name: e.target.value }))}
              onKeyDown={(e) => e.key === 'Enter' && handleSaveNewItem()}
              className={cn(AP_FIELD, 'font-semibold')}
            />
            <input
              type="text"
              placeholder="Description / notes"
              value={newItem.description}
              onChange={(e) => setNewItem((p) => ({ ...p, description: e.target.value }))}
              className={AP_FIELD}
            />
            <VendorSelect value={newItem.vendorId} onChange={(vendorId) => setNewItem((p) => ({ ...p, vendorId }))} />
            <input
              type="number"
              min={1}
              value={newItem.quantity}
              onChange={(e) => setNewItem((p) => ({ ...p, quantity: Math.max(1, Number(e.target.value)) }))}
              className={cn(AP_FIELD, 'px-1 text-center font-bold')}
              placeholder="Qty"
            />
            <input
              type="number"
              min={0}
              step={50000}
              value={newItem.unitPrice}
              onChange={(e) => setNewItem((p) => ({ ...p, unitPrice: Math.max(0, Number(e.target.value)) }))}
              className={cn(AP_FIELD, 'text-right')}
              placeholder="Unit price"
            />
            <div className="flex items-center justify-end gap-2">
              <span className="font-extrabold text-[12px] text-[#103633]">
                {((Number(newItem.quantity) || 1) * (Number(newItem.unitPrice) || 0)).toLocaleString('vi-VN')}
              </span>
              <button type="button" onClick={() => setIsAddingItem(false)} className="p-1 rounded text-[#718096] hover:text-[#181c1e] hover:bg-white" title="Cancel">
                <X size={14} />
              </button>
              <button
                type="button"
                onClick={handleSaveNewItem}
                disabled={!newItem.name.trim() || saving}
                className="flex items-center gap-1 px-2.5 h-7 text-[11px] font-bold text-white rounded bg-[#103633] hover:bg-[#164844] disabled:bg-[#A0AEC0] disabled:cursor-not-allowed"
              >
                <Check size={12} strokeWidth={2.5} />
                {formFor === 'new' ? 'Add' : 'Update'}
              </button>
            </div>
          </div>
        )}

        {/* Total footer row */}
        <div className={`grid ${AP_GRID} gap-3 px-4 py-3 bg-[#F7FAFA] border-t border-[#E2E8F0] items-center`}>
          <span className="col-span-6 text-right text-[11px] font-bold uppercase tracking-wider text-text-secondary">
            Total Annual Items
          </span>
          <span className="text-right pr-16">
            <VndAmount amount={totalBudget} size="md" className="text-text-primary font-bold" />
          </span>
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

  // Same rules as the backend: draft -> submit, changes requested -> resubmit, approved -> adjustment request.
  const canSubmit = plan.submitBlocker === null && !isSubmittingPlan;
  const submitLabel =
    plan.status === 'SUBMITTED' || plan.hasPendingAdjustment
      ? 'Waiting for Chairman'
      : plan.submitKind === 'RESUBMIT'
        ? 'Resubmit Plan'
        : plan.submitKind === 'ADDITION'
          ? 'Request Adjustment'
          : 'Submit Plan';
  const submitHint = plan.submitBlocker ?? undefined;

  return (
    <div className="flex items-center justify-between px-4 py-2.5 bg-white border-b border-[#EDF2F7]">
      <div className="flex items-center gap-3">
        <StatusBadge status={plan.status} />
        {plan.hasPendingAdjustment && (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold tracking-widest uppercase bg-[#FAF5FF] text-[#553C9A] border border-[#D6BCFA]">
            Adjustment pending
          </span>
        )}
        {plan.code && <span className="font-mono text-[12px] text-text-muted">{plan.code}</span>}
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
        <div className="text-[12px] text-text-muted">
          Total: <VndAmount amount={plan.total} size="sm" className="text-text-primary" />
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
          View Feedback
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
  onSubmitPlan?: () => void;
  isSubmittingPlan?: boolean;
  onSaveAnnualPurchase?: (item: AnnualPurchaseInput) => Promise<void>;
  onDeleteAnnualPurchase?: (id: string) => Promise<void>;
  /** Pagination of the events list (server-side). */
  eventsPagination?: Pagination;
  onEventsPageChange?: (page: number) => void;
  /** The plan's vendor list (managed on the Vendors page); annual purchases pick from it. */
  vendors?: Vendor[];
}

export function SetupPlanView({
  plan,
  onSubmitPlan,
  isSubmittingPlan,
  onSaveAnnualPurchase,
  onDeleteAnnualPurchase,
  eventsPagination,
  onEventsPageChange,
  vendors = [],
}: SetupPlanViewProps) {
  const navigate = useNavigate();
  const canEdit = plan.canEdit;
  const [activeTab, setActiveTab] = useState<TabKey>('events');
  const annualPurchases = plan.annualPurchases;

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
  ];

  return (
    <div className="flex flex-col gap-0 min-h-0">
      {/* Plan status header */}
      <PlanHeader
        plan={plan}
        onSubmitPlan={onSubmitPlan}
        isSubmittingPlan={isSubmittingPlan}
        onViewFeedback={() => navigate('/planning/feedback')}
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
            onSaveItem={onSaveAnnualPurchase}
            onDeleteItem={onDeleteAnnualPurchase}
          />
        )}
      </div>
    </div>
  );
}
