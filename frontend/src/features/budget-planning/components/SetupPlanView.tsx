import { useState } from 'react';
import { useNavigate } from 'react-router';
import {
  ListFilter,
  Plus,
  CalendarDays,
  ShoppingCart,
  Check,
  X,
  Trash2,
  FolderOpen,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { SetupPlan, AnnualPurchaseItem, BudgetBreakdown } from '../types';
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
  onUpdate,
  onDelete,
}: {
  item: AnnualPurchaseItem;
  index: number;
  onUpdate: (updated: AnnualPurchaseItem) => void;
  onDelete: (id: string) => void;
}) {
  const hasBreakdown = !!item.breakdown;
  const [breakdownOpen, setBreakdownOpen] = useState(false);

  const handleUpdateBreakdown = (updatedBreakdown: BudgetBreakdown) => {
    onUpdate({
      ...item,
      items: updatedBreakdown.lineItems.length,
      breakdown: updatedBreakdown,
    });
  };

  const handleDeleteBreakdown = () => {
    onUpdate({
      ...item,
      items: undefined,
      breakdown: undefined,
    });
    setBreakdownOpen(false);
  };

  const handleCreateBreakdown = () => {
    const newBd: BudgetBreakdown = {
      id: `bd-${Date.now()}`,
      name: `${item.name.toUpperCase()} BREAKDOWN`,
      icon: 'equipment',
      lineItems: [],
    };
    onUpdate({
      ...item,
      items: 0,
      breakdown: newBd,
    });
    setBreakdownOpen(true);
  };

  return (
    <>
      {/* Top-level item row — Image 2 style */}
      <div
        className={cn(
          'grid grid-cols-[2fr_1fr_80px_130px_60px_80px] gap-0 px-5 py-3 border-b border-[#F0F4F4] items-center group',
          'hover:bg-[#F7FAFA] transition-colors',
          index % 2 === 0 ? 'bg-white' : 'bg-[#FAFCFC]',
        )}
      >
        {/* Item name — bold, blue link style like screenshot */}
        <button
          type="button"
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
          {item.items !== undefined ? item.items : '—'}
        </span>

        {/* Actions */}
        <div className="flex items-center justify-end gap-1.5 text-right">
          {hasBreakdown ? (
            <button
              type="button"
              className="text-[11px] font-bold text-[#103633] hover:text-[#164844] hover:underline transition-colors uppercase tracking-wider"
              onClick={() => setBreakdownOpen((v) => !v)}
            >
              EDIT
            </button>
          ) : (
            <button
              type="button"
              className="text-[10px] font-semibold text-[#0070BB] hover:underline transition-colors uppercase"
              onClick={handleCreateBreakdown}
              title="Thêm phân bổ"
            >
              + BREAKDOWN
            </button>
          )}

          <button
            type="button"
            onClick={() => onDelete(item.id)}
            className="opacity-0 group-hover:opacity-100 p-1 text-[#A0AEC0] hover:text-red-500 rounded transition-all ml-1"
            title="Xóa item"
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>

      {/* Inline breakdown section — with showParticipantDepend={false} */}
      {hasBreakdown && breakdownOpen && item.breakdown && (
        <div className="bg-[#F7FAFA] border-b border-[#E2E8F0] px-4 py-3 animate-in fade-in duration-150">
          <BudgetBreakdownSection
            breakdown={item.breakdown}
            defaultOpen
            showParticipantDepend={false}
            onUpdateBreakdown={handleUpdateBreakdown}
            onDeleteBreakdown={handleDeleteBreakdown}
          />
        </div>
      )}
    </>
  );
}

// ─── Annual Purchases Tab ─────────────────────────────────────────────────────

function AnnualPurchasesTab({
  purchases,
  setPurchases,
}: {
  purchases: AnnualPurchaseItem[];
  setPurchases: React.Dispatch<React.SetStateAction<AnnualPurchaseItem[]>>;
}) {
  const totalBudget = purchases.reduce((acc, item) => acc + item.totalPrice, 0);

  // ── Inline Add Item State ──
  const [isAddingItem, setIsAddingItem] = useState(false);
  const [newItem, setNewItem] = useState({
    name: '',
    category: 'Hardware',
    quantity: 1,
    unitPrice: 1000000,
  });

  // ── Add Breakdown Modal State ──
  const [showAddBreakdownModal, setShowAddBreakdownModal] = useState(false);
  const [newBreakdownName, setNewBreakdownName] = useState('');
  const [selectedItemIdForBreakdown, setSelectedItemIdForBreakdown] = useState<string>('');

  const handleSaveNewItem = () => {
    if (!newItem.name.trim()) return;
    const qty = Math.max(1, Number(newItem.quantity) || 1);
    const price = Math.max(0, Number(newItem.unitPrice) || 0);

    const created: AnnualPurchaseItem = {
      id: `ap-${Date.now()}`,
      name: newItem.name.trim(),
      category: newItem.category,
      quantity: qty,
      unitPrice: price,
      totalPrice: qty * price,
      items: undefined,
      status: 'PLANNED',
    };

    setPurchases((prev) => [...prev, created]);
    setIsAddingItem(false);
    setNewItem({ name: '', category: 'Hardware', quantity: 1, unitPrice: 1000000 });
  };

  const handleUpdateItem = (updated: AnnualPurchaseItem) => {
    setPurchases((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
  };

  const handleDeleteItem = (id: string) => {
    setPurchases((prev) => prev.filter((p) => p.id !== id));
  };

  const handleCreateBreakdownSubmit = () => {
    if (!newBreakdownName.trim()) return;
    const nameUpper = newBreakdownName.trim().toUpperCase();

    if (selectedItemIdForBreakdown) {
      setPurchases((prev) =>
        prev.map((item) => {
          if (item.id === selectedItemIdForBreakdown) {
            return {
              ...item,
              items: item.breakdown ? item.breakdown.lineItems.length : 0,
              breakdown: {
                id: `bd-${Date.now()}`,
                name: nameUpper,
                icon: 'equipment',
                lineItems: item.breakdown ? item.breakdown.lineItems : [],
              },
            };
          }
          return item;
        })
      );
    } else {
      const created: AnnualPurchaseItem = {
        id: `ap-${Date.now()}`,
        name: newBreakdownName.trim(),
        category: 'Hardware',
        quantity: 1,
        unitPrice: 0,
        totalPrice: 0,
        items: 0,
        status: 'PLANNED',
        breakdown: {
          id: `bd-${Date.now()}`,
          name: nameUpper,
          icon: 'folder',
          lineItems: [],
        },
      };
      setPurchases((prev) => [...prev, created]);
    }

    setNewBreakdownName('');
    setSelectedItemIdForBreakdown('');
    setShowAddBreakdownModal(false);
  };

  return (
    <div className="flex flex-col gap-4">
      {/* ── Main table card ── */}
      <div className="bg-white rounded-lg border border-[#EDF2F7] shadow-sm overflow-hidden">

        {/* Table header row — Image 2 style */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-[#EDF2F7]">
          <h2 className="text-[13px] font-bold tracking-widest uppercase text-text-primary">
            Annual Equipment
          </h2>
          <span className="text-[11px] font-semibold tracking-wider uppercase text-[#0070BB]">
            Unallocated to Specific Events
          </span>
        </div>

        {/* Column headers */}
        <div className="grid grid-cols-[2fr_1fr_80px_130px_60px_80px] gap-0 px-5 py-2 bg-[#F7FAFA] border-b border-[#EDF2F7]">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">Item Name</span>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">Category</span>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted text-center">QTY</span>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted text-right">Unit Price</span>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted text-center">Items</span>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted text-right">Actions</span>
        </div>

        {/* Purchase rows — each can expand its breakdown without Depend on Participant */}
        <div>
          {purchases.map((item, idx) => (
            <AnnualPurchaseRow
              key={item.id}
              item={item}
              index={idx}
              onUpdate={handleUpdateItem}
              onDelete={handleDeleteItem}
            />
          ))}
        </div>

        {/* Inline Add Item Row when + ADD ITEM is clicked */}
        {isAddingItem && (
          <div className="grid grid-cols-[2fr_1fr_80px_130px_60px_80px] gap-2 px-5 py-2.5 bg-[#F0F7F6] border-b border-[#103633]/30 items-center animate-in fade-in duration-150">
            <div>
              <input
                autoFocus
                type="text"
                placeholder="Item Name *"
                value={newItem.name}
                onChange={(e) => setNewItem((p) => ({ ...p, name: e.target.value }))}
                className="w-full bg-white rounded border border-[#CBD5E0] px-2 py-1 text-[12px] font-semibold text-[#181c1e] focus:outline-none focus:border-[#103633]"
              />
            </div>
            <div>
              <select
                value={newItem.category}
                onChange={(e) => setNewItem((p) => ({ ...p, category: e.target.value }))}
                className="w-full bg-white rounded border border-[#CBD5E0] px-2 py-1 text-[11px] text-[#0070BB] font-medium focus:outline-none focus:border-[#103633]"
              >
                <option value="Hardware">Hardware</option>
                <option value="Consumables">Consumables</option>
                <option value="Services">Services</option>
                <option value="Apparel">Apparel</option>
                <option value="Operations">Operations</option>
              </select>
            </div>
            <div>
              <input
                type="number"
                min={1}
                value={newItem.quantity}
                onChange={(e) => setNewItem((p) => ({ ...p, quantity: Math.max(1, Number(e.target.value)) }))}
                className="w-full bg-white rounded border border-[#CBD5E0] px-1 py-1 text-[12px] text-center font-mono focus:outline-none focus:border-[#103633]"
              />
            </div>
            <div>
              <input
                type="number"
                min={0}
                step={50000}
                value={newItem.unitPrice}
                onChange={(e) => setNewItem((p) => ({ ...p, unitPrice: Math.max(0, Number(e.target.value)) }))}
                className="w-full bg-white rounded border border-[#CBD5E0] px-1.5 py-1 text-[12px] text-right focus:outline-none focus:border-[#103633]"
              />
            </div>
            <div className="text-center text-[12px] text-text-muted">—</div>
            <div className="flex items-center justify-end gap-1">
              <button
                type="button"
                onClick={() => setIsAddingItem(false)}
                className="p-1 rounded text-[#718096] hover:text-[#181c1e] text-[11px]"
                title="Hủy"
              >
                <X size={14} />
              </button>
              <button
                type="button"
                onClick={handleSaveNewItem}
                disabled={!newItem.name.trim()}
                className={cn(
                  'flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold text-white rounded transition-colors',
                  newItem.name.trim() ? 'bg-[#103633] hover:bg-[#164844]' : 'bg-[#A0AEC0] cursor-not-allowed'
                )}
              >
                <Check size={12} strokeWidth={2.5} />
                Save
              </button>
            </div>
          </div>
        )}

        {/* Total footer row */}
        <div className="grid grid-cols-[2fr_1fr_80px_130px_60px_80px] gap-0 px-5 py-3 bg-[#F7FAFA] border-t border-[#E2E8F0]">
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
            type="button"
            id="add-purchase-btn"
            onClick={() => setIsAddingItem(true)}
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
          type="button"
          id="add-breakdown-btn"
          onClick={() => {
            setNewBreakdownName('');
            setSelectedItemIdForBreakdown(purchases[0]?.id || '');
            setShowAddBreakdownModal(true);
          }}
          className="flex items-center gap-2 px-4 py-2 text-[12px] font-semibold text-[#103633] border border-dashed border-[#103633] rounded-lg hover:bg-[#EEF5F4] transition-colors"
        >
          <Plus size={13} />
          ADD BREAKDOWN
        </button>
      </div>

      {/* ── Add Breakdown Modal ── */}
      {showAddBreakdownModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-lg shadow-xl border border-[#EDF2F7] w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EDF2F7] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FolderOpen size={16} className="text-[#103633]" />
                <h3 className="text-[14px] font-bold text-[#181c1e] uppercase tracking-wide">
                  Add Annual Breakdown
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAddBreakdownModal(false)}
                className="text-[#718096] hover:text-[#181c1e] p-1 rounded"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-5 flex flex-col gap-4">
              <div>
                <label className="block text-[11px] font-bold text-[#4A5568] uppercase tracking-wider mb-1.5">
                  Tên Phân bổ / Danh mục chi phí *
                </label>
                <input
                  autoFocus
                  type="text"
                  value={newBreakdownName}
                  onChange={(e) => setNewBreakdownName(e.target.value)}
                  className="w-full bg-[#F7FAFA] border border-[#CBD5E0] rounded-md px-3 py-2 text-[13px] font-semibold text-[#181c1e] focus:outline-none focus:border-[#103633] focus:bg-white"
                  placeholder="e.g. ANNUAL AUDIO & LIGHTING GEAR"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#4A5568] uppercase tracking-wider mb-1.5">
                  Gắn vào Thiết bị Hàng năm (Tùy chọn)
                </label>
                <select
                  value={selectedItemIdForBreakdown}
                  onChange={(e) => setSelectedItemIdForBreakdown(e.target.value)}
                  className="w-full bg-[#F7FAFA] border border-[#CBD5E0] rounded-md px-3 py-2 text-[12px] font-medium text-[#181c1e] focus:outline-none focus:border-[#103633] focus:bg-white"
                >
                  <option value="">Tạo như một Hạng mục Thiết bị Mới</option>
                  {purchases.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.category})
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-[#718096] mt-1">
                  Chọn thiết bị cần thêm danh sách chi tiết breakdown, hoặc tạo mới.
                </p>
              </div>
            </div>
            <div className="px-5 py-3 bg-[#F7FAFA] border-t border-[#EDF2F7] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddBreakdownModal(false)}
                className="px-3.5 py-1.5 text-[12px] font-semibold text-[#4A5568] hover:bg-[#E2E8F0] rounded transition-colors"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleCreateBreakdownSubmit}
                disabled={!newBreakdownName.trim()}
                className="px-4 py-1.5 text-[12px] font-bold text-white bg-[#103633] hover:bg-[#164844] rounded transition-colors disabled:opacity-50"
              >
                Tạo Breakdown
              </button>
            </div>
          </div>
        </div>
      )}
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
  const [annualPurchases, setAnnualPurchases] = useState<AnnualPurchaseItem[]>(plan.annualPurchases);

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
        {activeTab === 'annual-purchases' && (
          <AnnualPurchasesTab purchases={annualPurchases} setPurchases={setAnnualPurchases} />
        )}
      </div>
    </div>
  );
}
