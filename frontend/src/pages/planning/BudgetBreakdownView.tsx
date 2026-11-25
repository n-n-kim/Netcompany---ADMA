import { useState, useEffect, useMemo } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Folder,
  FolderOpen,
  Plus,
  MoreVertical,
  Store,
  Check,
  X,
  ArrowLeft,
  ChevronsUpDown,
  Building2,
  Trash2,
  Pencil,
  PieChart,
  LayoutList,
  Sparkles,
  HelpCircle,
  Lock,
  CalendarDays,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { useEventEditorData, useSaveEventBudget, VendorSelect } from '@/features/budget-planning';
import type { QuantityMode } from '@/types/planning';
import { getApiErrorMessage } from '@/utils/api-error';

/** A planned date of the event (an item is bought on some of them). */
export interface Occurrence {
  id: string;
  date: string;
}

export interface BudgetLineItem {
  /** server id, or `new-…` until saved */
  id: string;
  lineNo: number;
  title: string;
  titleVi?: string;
  description: string;
  vendor?: string;
  /** The vendor picked from the shared vendor list. */
  vendorId?: string;
  /** FIXED: `quantity` units per session. PER_PARTICIPANT: `quantity` units per participant per session. */
  quantityMode: QuantityMode;
  quantity: number;
  unitPrice: number;
  /** Σ over the chosen dates of unit price × (override ?? units per session) */
  total: number;
  /** Occurrence ids the item is bought on. undefined = every date. */
  selectedOccurrenceIds?: string[];
  /** Units bought on one date instead of the usual quantity (occurrenceId -> units). Missing = no override. */
  overrides: Record<string, number>;
}

export interface BudgetBreakdownGroup {
  /** server id, or `new-…` until saved */
  id: string;
  name: string;
  isOpen: boolean;
  lineItems: BudgetLineItem[];
}

export interface BudgetBreakdownViewProps {
  eventId: string;
  eventName?: string;
  onBackToSetup: () => void;
  onConfirm: () => void;
  /** The plan cannot be changed now: everything is shown but nothing can be changed. */
  readOnly?: boolean;
  /** Used by items that depend on the number of participants. */
  expectedParticipants?: number;
  hideHeaderBreadcrumb?: boolean;
  /** When false, hide the 'Depend on Participant' column and inputs */
  showParticipantDepend?: boolean;
}

const GRID_WITH_DEPEND = 'grid-cols-[32px_minmax(120px,1.5fr)_minmax(100px,1.3fr)_minmax(150px,1.3fr)_120px_72px_90px_100px_150px]';
const GRID_NO_DEPEND = 'grid-cols-[32px_minmax(120px,1.6fr)_minmax(100px,1.4fr)_minmax(150px,1.3fr)_72px_90px_100px_150px]';

const sessionsOf = (item: BudgetLineItem, all: Occurrence[]) => item.selectedOccurrenceIds?.length ?? all.length;
/** Units bought per session. */
const unitsPerSession = (mode: QuantityMode, quantity: number, participants: number) =>
  mode === 'PER_PARTICIPANT' ? quantity * participants : quantity;
/** Σ over the chosen dates of unit price × (override ?? units per session): same formula as the backend. */
const withTotal = (item: BudgetLineItem, all: Occurrence[], participants: number): BudgetLineItem => {
  const base = unitsPerSession(item.quantityMode, item.quantity, participants);
  const ids = item.selectedOccurrenceIds ?? all.map((o) => o.id);
  return { ...item, total: ids.reduce((sum, id) => sum + item.unitPrice * (item.overrides[id] ?? base), 0) };
};

/** The editable fields of a line (add / edit form). */
interface LineDraft {
  title: string;
  description: string;
  vendorId: string;
  quantityMode: QuantityMode;
  quantity: number;
  unitPrice: number;
}
const EMPTY_LINE: LineDraft = { title: '', description: '', vendorId: '', quantityMode: 'FIXED', quantity: 1, unitPrice: 1000000 };

export function BudgetBreakdownView({
  eventId,
  eventName = '',
  onBackToSetup,
  onConfirm,
  expectedParticipants,
  readOnly = false,
  hideHeaderBreadcrumb = false,
  showParticipantDepend = true,
}: BudgetBreakdownViewProps) {
  const data = useEventEditorData(eventId);
  const saveBudget = useSaveEventBudget(eventId);
  const createBreakdown = { isPending: false };
  const planVendors = data.vendors;
  const participants = expectedParticipants ?? data.event?.expectedParticipants ?? 0;

  // Planned dates of the saved event: what an item can be bought on.
  const occurrences: Occurrence[] = useMemo(
    () =>
      data.occurrences
        .filter((o) => o.status === 'PLANNED')
        .map((o) => {
          const [y, m, d] = o.occurrenceDate.split('-').map(Number);
          return {
            id: o.id,
            date: new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }),
          };
        }),
    [data.occurrences],
  );

  // ── View Mode: Detail vs Summary ──
  const [viewMode, setViewMode] = useState<'DETAIL' | 'SUMMARY'>('DETAIL');

  // ── Breakdown Groups State (edited locally, saved with "Save") ──
  const [breakdowns, setBreakdowns] = useState<BudgetBreakdownGroup[]>([]);
  const [hydrated, setHydrated] = useState(false);

  // ── Modals State ──
  const [showAddBreakdownModal, setShowAddBreakdownModal] = useState(false);
  const [newBreakdownName, setNewBreakdownName] = useState('');

  /** The line being added (itemId null) or edited, with its draft. */
  const [lineForm, setLineForm] = useState<{ breakdownId: string; itemId: string | null; draft: LineDraft } | null>(null);
  /** The breakdown whose name is being edited in place. */
  const [renaming, setRenaming] = useState<{ id: string; value: string } | null>(null);

  const [menuOpenBreakdownId, setMenuOpenBreakdownId] = useState<string | null>(null);
  const [deletingBreakdown, setDeletingBreakdown] = useState<{ id: string; name: string; count: number } | null>(null);

  // ── Calculations ──
  const grandTotal = breakdowns.reduce((total, group) => total + group.lineItems.reduce((sub, item) => sub + item.total, 0), 0);
  const totalItemsCount = breakdowns.reduce((acc, group) => acc + group.lineItems.length, 0);

  // ── Build the screen from what the server has: the event's categories with their items ──
  useEffect(() => {
    if (hydrated || !data.budgetLoaded || !data.loaded) return;
    const vendorName = new Map(data.vendors.map((v) => [v.id, v.name]));
    const allIds = occurrences.map((o) => o.id);
    setBreakdowns(
      data.categories.map((c) => ({
        id: c.id,
        name: c.name,
        isOpen: true,
        lineItems: data.items
          .filter((it) => it.categoryId === c.id)
          .map((it, idx) => {
            const own = data.selections.filter((s) => s.itemId === it.id && allIds.includes(s.occurrenceId));
            const dates = own.map((s) => s.occurrenceId);
            const overrides = Object.fromEntries(
              own.filter((s) => s.quantityOverride !== null).map((s) => [s.occurrenceId, Number(s.quantityOverride)]),
            );
            const line: BudgetLineItem = {
              id: it.id,
              lineNo: idx + 1,
              title: it.name,
              description: it.description ?? '',
              vendor: it.vendorId ? vendorName.get(it.vendorId) : undefined,
              vendorId: it.vendorId ?? undefined,
              quantityMode: it.quantityMode,
              quantity: Number(it.quantity),
              unitPrice: Number(it.unitPrice),
              total: 0,
              selectedOccurrenceIds: dates.length === allIds.length ? undefined : dates,
              overrides,
            };
            return withTotal(line, occurrences, participants);
          }),
      })),
    );
    setHydrated(true);
  }, [hydrated, data.budgetLoaded, data.loaded, data.categories, data.items, data.selections, data.vendors, occurrences, participants]);

  // Participant-based items follow the participant count.
  useEffect(() => {
    if (!participants) return;
    setBreakdowns((prev) =>
      prev.map((group) => ({
        ...group,
        lineItems: group.lineItems.map((item) =>
          item.quantityMode === 'PER_PARTICIPANT' ? withTotal(item, occurrences, participants) : item,
        ),
      })),
    );
  }, [participants]);

  // ── Save: categories and items as a diff against the server ──
  const handleSaveEventBreakdown = async () => {
    if (readOnly) {
      onConfirm();
      return;
    }
    const allIds = occurrences.map((o) => o.id);
    const empty = breakdowns.flatMap((g) => g.lineItems).find((i) => (i.selectedOccurrenceIds ?? allIds).length === 0);
    if (empty) {
      toast.error(`"${empty.title}" is not bought on any date. Pick at least one session.`);
      return;
    }
    if (lineForm) {
      toast.error('Save or cancel the line you are editing first.');
      return;
    }
    try {
      await saveBudget.mutateAsync({
        groups: breakdowns.map((g) => ({
          id: g.id,
          name: g.name,
          lines: g.lineItems.map((i) => ({
            id: i.id,
            categoryId: g.id,
            name: i.title,
            description: i.description,
            vendorId: i.vendorId ?? null,
            quantityMode: i.quantityMode,
            quantity: i.quantity,
            unitPrice: i.unitPrice,
            occurrenceIds: i.selectedOccurrenceIds ?? allIds,
            overrides: i.overrides,
          })),
        })),
        server: { categories: data.categories, items: data.items, selections: data.selections },
      });
      toast.success('Event budget saved!');
      onConfirm();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to save the event budget.'));
    }
  };

  const sortedBreakdownSummaries = [...breakdowns]
    .map((group) => {
      const subtotal = group.lineItems.reduce((acc, item) => acc + item.total, 0);
      return { group, subtotal, pct: grandTotal > 0 ? (subtotal / grandTotal) * 100 : 0 };
    })
    .sort((a, b) => b.subtotal - a.subtotal);

  // ── Accordion Handlers ──
  const toggleBreakdown = (id: string) => setBreakdowns((prev) => prev.map((b) => (b.id === id ? { ...b, isOpen: !b.isOpen } : b)));
  const handleExpandAll = () => setBreakdowns((prev) => prev.map((b) => ({ ...b, isOpen: true })));
  const handleCollapseAll = () => setBreakdowns((prev) => prev.map((b) => ({ ...b, isOpen: false })));

  // ── Breakdown (category of this event) CRUD: local until "Save" ──
  const handleCreateBreakdown = () => {
    if (readOnly) return;
    const name = newBreakdownName.trim();
    if (!name) return;
    if (breakdowns.some((g) => g.name.trim().toLowerCase() === name.toLowerCase())) {
      toast.error('This event already has a breakdown with that name.');
      return;
    }
    setBreakdowns((prev) => [...prev, { id: `new-${Date.now()}`, name, isOpen: true, lineItems: [] }]);
    setNewBreakdownName('');
    setShowAddBreakdownModal(false);
  };

  const handleOpenDeleteBreakdown = (group: BudgetBreakdownGroup) => {
    setDeletingBreakdown({ id: group.id, name: group.name, count: group.lineItems.length });
    setMenuOpenBreakdownId(null);
  };

  const handleConfirmDeleteBreakdown = () => {
    if (readOnly || !deletingBreakdown) return;
    setBreakdowns((prev) => prev.filter((b) => b.id !== deletingBreakdown.id));
    setDeletingBreakdown(null);
  };

  // ── Breakdown rename (in place, saved with "Save") ──
  const commitRename = () => {
    if (!renaming) return;
    const name = renaming.value.trim();
    if (name && breakdowns.some((g) => g.id !== renaming.id && g.name.trim().toLowerCase() === name.toLowerCase())) {
      toast.error('This event already has a breakdown with that name.');
      return;
    }
    if (name) setBreakdowns((prev) => prev.map((g) => (g.id === renaming.id ? { ...g, name } : g)));
    setRenaming(null);
  };

  // ── Line add / edit (one form at a time) ──
  const handleOpenAddLineItem = (breakdownId: string) => {
    if (readOnly) return;
    setBreakdowns((prev) => prev.map((b) => (b.id === breakdownId ? { ...b, isOpen: true } : b)));
    setLineForm({ breakdownId, itemId: null, draft: { ...EMPTY_LINE } });
  };
  const handleOpenEditLineItem = (breakdownId: string, item: BudgetLineItem) => {
    if (readOnly) return;
    setLineForm({
      breakdownId,
      itemId: item.id,
      draft: {
        title: item.title,
        description: item.description,
        vendorId: item.vendorId ?? '',
        quantityMode: item.quantityMode,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
      },
    });
  };
  const setDraft = (patch: Partial<LineDraft>) => setLineForm((f) => (f ? { ...f, draft: { ...f.draft, ...patch } } : f));

  const handleSaveLineItem = () => {
    if (readOnly || !lineForm || !lineForm.draft.title.trim()) return;
    const d = lineForm.draft;
    const vendor = planVendors.find((v) => v.id === d.vendorId);
    const fields = {
      title: d.title.trim(),
      description: d.description.trim(),
      vendor: vendor?.name,
      vendorId: vendor?.id,
      quantityMode: d.quantityMode,
      quantity: Math.max(0.01, Number(d.quantity) || 1),
      unitPrice: Math.max(0, Number(d.unitPrice) || 0),
    };
    setBreakdowns((prev) =>
      prev.map((b) => {
        if (b.id !== lineForm.breakdownId) return b;
        if (lineForm.itemId) {
          return { ...b, lineItems: b.lineItems.map((i) => (i.id === lineForm.itemId ? withTotal({ ...i, ...fields }, occurrences, participants) : i)) };
        }
        const item = withTotal({ id: `new-${Date.now()}`, lineNo: b.lineItems.length + 1, total: 0, overrides: {}, ...fields }, occurrences, participants);
        return { ...b, lineItems: [...b.lineItems, item], isOpen: true };
      }),
    );
    setLineForm(null);
  };

  const handleDeleteLineItem = (breakdownId: string, itemId: string) => {
    if (readOnly) return;
    setBreakdowns((prev) => prev.map((b) => (b.id === breakdownId ? { ...b, lineItems: b.lineItems.filter((i) => i.id !== itemId) } : b)));
  };

  const updateLine = (breakdownId: string, itemId: string, change: (item: BudgetLineItem) => BudgetLineItem) =>
    setBreakdowns((prev) =>
      prev.map((b) =>
        b.id !== breakdownId ? b : { ...b, lineItems: b.lineItems.map((i) => (i.id === itemId ? withTotal(change(i), occurrences, participants) : i)) },
      ),
    );

  // ── Sessions picker: which dates an item is bought on, and an optional quantity for one date ──
  const [occurrencePickerKey, setOccurrencePickerKey] = useState<string | null>(null);
  // The table scrolls horizontally, so the picker is positioned on the screen (fixed), under its button.
  const [pickerPos, setPickerPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });

  const handleToggleOccurrence = (breakdownId: string, itemId: string, occId: string) =>
    updateLine(breakdownId, itemId, (item) => {
      const current = item.selectedOccurrenceIds ?? occurrences.map((o) => o.id);
      const removing = current.includes(occId);
      const next = removing ? current.filter((id) => id !== occId) : [...current, occId];
      const overrides = { ...item.overrides };
      if (removing) delete overrides[occId]; // not bought that day: no override either
      return { ...item, overrides, selectedOccurrenceIds: next.length === occurrences.length ? undefined : next };
    });
  const handleSetOverride = (breakdownId: string, itemId: string, occId: string, raw: string) =>
    updateLine(breakdownId, itemId, (item) => {
      const overrides = { ...item.overrides };
      const value = Number(raw);
      if (raw.trim() === '' || !Number.isFinite(value) || value <= 0) delete overrides[occId];
      else overrides[occId] = value;
      return { ...item, overrides };
    });
  const handleSelectAllOccurrences = (breakdownId: string, itemId: string) =>
    updateLine(breakdownId, itemId, (item) => ({ ...item, selectedOccurrenceIds: undefined }));
  const handleClearOccurrences = (breakdownId: string, itemId: string) =>
    updateLine(breakdownId, itemId, (item) => ({ ...item, selectedOccurrenceIds: [], overrides: {} }));

  /** Cell + popover of the SESSIONS column. */
  const sessionsCell = (breakdownId: string, item: BudgetLineItem) => {
    const key = `${breakdownId}:${item.id}`;
    const open = occurrencePickerKey === key;
    const selected = new Set(item.selectedOccurrenceIds ?? occurrences.map((o) => o.id));
    const base = unitsPerSession(item.quantityMode, item.quantity, participants);
    const overrideCount = Object.keys(item.overrides).length;
    return (
      <div className="relative flex justify-center">
        <button
          type="button"
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            setPickerPos({ top: Math.min(r.bottom + 4, window.innerHeight - 380), left: Math.max(8, r.right - 320) });
            setOccurrencePickerKey(open ? null : key);
          }}
          className={cn(
            'inline-flex items-center gap-1 whitespace-nowrap rounded px-2 py-1 font-mono text-[11px] border transition-colors hover:border-[#103633] cursor-pointer',
            sessionsOf(item, occurrences) === 0 ? 'border-[#FEB2B2] bg-[#FFF5F5] text-[#C53030]' : 'border-[#E2E8F0] bg-[#EDF2F7] text-[#4A5568]',
          )}
          title="Dates this item is bought on, and a different quantity for one date"
        >
          <CalendarDays size={11} />
          {sessionsOf(item, occurrences)}/{occurrences.length}
          {overrideCount > 0 && <span className="ml-0.5 rounded bg-[#FEEBC8] px-1 text-[9px] font-bold text-[#9C4221]">{overrideCount} adj.</span>}
        </button>
        {open && (
          <>
            <div className="fixed inset-0 z-30" onClick={() => setOccurrencePickerKey(null)} />
            <div style={{ top: pickerPos.top, left: pickerPos.left }} className="fixed z-40 w-80 rounded-md border border-[#EDF2F7] bg-white shadow-xl">
              <div className="flex items-center justify-between px-3 py-2 border-b border-[#EDF2F7] text-[11px]">
                <span className="font-bold uppercase tracking-wider text-[#4A5568]">Sessions · {item.title}</span>
                {!readOnly && (
                  <span className="flex gap-2">
                    <button type="button" onClick={() => handleSelectAllOccurrences(breakdownId, item.id)} className="font-semibold text-[#103633] hover:underline">
                      All
                    </button>
                    <button type="button" onClick={() => handleClearOccurrences(breakdownId, item.id)} className="font-semibold text-[#718096] hover:underline">
                      None
                    </button>
                  </span>
                )}
              </div>
              <div className="grid grid-cols-[1fr_96px] gap-2 px-3 py-1.5 bg-[#F7FAFA] text-[9px] font-bold uppercase tracking-wider text-[#718096]">
                <span>Date</span>
                <span className="text-center">Qty override</span>
              </div>
              <div className="max-h-64 overflow-y-auto py-1">
                {occurrences.map((o) => {
                  const on = selected.has(o.id);
                  return (
                    <div key={o.id} className={cn('grid grid-cols-[1fr_96px] items-center gap-2 px-3 py-1', on ? 'hover:bg-[#F7FAFA]' : 'opacity-60')}>
                      <label className="flex items-center gap-2 text-[12px] cursor-pointer">
                        <input type="checkbox" disabled={readOnly} checked={on} onChange={() => handleToggleOccurrence(breakdownId, item.id, o.id)} />
                        {o.date}
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="any"
                        disabled={readOnly || !on}
                        value={item.overrides[o.id] ?? ''}
                        placeholder={on ? String(base) : '—'}
                        onChange={(e) => handleSetOverride(breakdownId, item.id, o.id, e.target.value)}
                        className={cn(
                          'w-full rounded border px-2 py-1 text-center text-[12px] focus:outline-none focus:border-[#103633] disabled:bg-[#F7FAFA]',
                          item.overrides[o.id] !== undefined ? 'border-[#F6AD55] bg-[#FFFAF0] font-bold' : 'border-[#E2E8F0]',
                        )}
                        title="Leave empty to use the usual quantity"
                      />
                    </div>
                  );
                })}
              </div>
              <p className="px-3 py-2 border-t border-[#EDF2F7] text-[10px] leading-relaxed text-[#718096]">
                Usual quantity: <strong>{base}</strong> per session. Type a number to buy a different quantity on that date; leave it empty to keep the
                usual quantity.
              </p>
            </div>
          </>
        )}
      </div>
    );
  };

  const grid = showParticipantDepend ? GRID_WITH_DEPEND : GRID_NO_DEPEND;
  const fieldCls =
    'w-full h-8 bg-white rounded border border-[#CBD5E0] px-2.5 text-[12px] text-[#181c1e] focus:outline-none focus:border-[#103633] focus:ring-1 focus:ring-[#103633]';

  /** The add / edit form, laid out on the same grid as a row. */
  const lineFormRow = (breakdownId: string, lineNo: number) => {
    if (!lineForm) return null;
    const d = lineForm.draft;
    const preview = withTotal(
      {
        id: 'preview',
        lineNo,
        title: d.title,
        description: d.description,
        quantityMode: d.quantityMode,
        quantity: Number(d.quantity) || 0,
        unitPrice: Number(d.unitPrice) || 0,
        total: 0,
        overrides: lineForm.itemId ? breakdowns.find((b) => b.id === breakdownId)?.lineItems.find((i) => i.id === lineForm.itemId)?.overrides ?? {} : {},
        selectedOccurrenceIds: lineForm.itemId
          ? breakdowns.find((b) => b.id === breakdownId)?.lineItems.find((i) => i.id === lineForm.itemId)?.selectedOccurrenceIds
          : undefined,
      },
      occurrences,
      participants,
    );
    return (
      <div className={cn('grid gap-3 px-4 py-3 bg-[#F0F7F6] border-y-2 border-[#103633]/30 items-center text-[12px]', grid)}>
        <div className="font-mono text-[11px] text-[#103633] font-bold">{String(lineNo).padStart(2, '0')}</div>
        <input autoFocus placeholder="Item title *" value={d.title} onChange={(e) => setDraft({ title: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && handleSaveLineItem()} className={cn(fieldCls, 'font-semibold')} />
        <input placeholder="Description / notes" value={d.description} onChange={(e) => setDraft({ description: e.target.value })} className={fieldCls} />
        <VendorSelect value={d.vendorId} onChange={(vendorId) => setDraft({ vendorId })} />
        {showParticipantDepend && quantityTypeSelect(d.quantityMode, (m) => setDraft({ quantityMode: m }))}
        <div className="relative">
          <input
            type="number"
            min={0}
            step="any"
            value={d.quantity}
            onChange={(e) => setDraft({ quantity: Number(e.target.value) })}
            className={cn(fieldCls, 'text-center font-bold px-1')}
            title={d.quantityMode === 'PER_PARTICIPANT' ? 'Units per participant' : 'Units per session'}
          />
          {d.quantityMode === 'PER_PARTICIPANT' && (
            <span className="absolute left-0 right-0 -bottom-4 text-center text-[9px] font-semibold text-[#0B6B38] whitespace-nowrap">
              × {participants} pax = {unitsPerSession(d.quantityMode, Number(d.quantity) || 0, participants)}
            </span>
          )}
        </div>
        <div className="text-center font-mono text-[11px] text-[#4A5568]">
          {lineForm.itemId ? sessionsOf(preview, occurrences) : occurrences.length}/{occurrences.length}
        </div>
        <input type="number" min={0} step={1000} value={d.unitPrice} onChange={(e) => setDraft({ unitPrice: Number(e.target.value) })} className={cn(fieldCls, 'text-right')} />
        <div className="flex items-center justify-end gap-2">
          <span className="font-extrabold text-[12px] text-[#103633]">{preview.total.toLocaleString('vi-VN')}</span>
          <button type="button" onClick={() => setLineForm(null)} className="p-1 rounded text-[#718096] hover:text-[#181c1e] hover:bg-white" title="Cancel">
            <X size={14} />
          </button>
          <button
            type="button"
            onClick={handleSaveLineItem}
            disabled={!d.title.trim()}
            className="flex items-center gap-1 px-2.5 h-7 text-[11px] font-bold text-white rounded bg-[#103633] hover:bg-[#164844] disabled:bg-[#A0AEC0] disabled:cursor-not-allowed"
          >
            <Check size={12} strokeWidth={2.5} />
            {lineForm.itemId ? 'Update' : 'Add'}
          </button>
        </div>
      </div>
    );
  };

  /** Quantity type select (rows and form). */
  const quantityTypeSelect = (value: QuantityMode, onChange: (m: QuantityMode) => void) => (
    <select
      value={value}
      disabled={readOnly}
      onChange={(e) => onChange(e.target.value as QuantityMode)}
      className="w-full h-8 bg-white rounded border border-[#CBD5E0] px-1.5 text-[11px] font-semibold text-[#181c1e] focus:outline-none focus:border-[#103633]"
    >
      <option value="FIXED">Fixed</option>
      <option value="PER_PARTICIPANT">Per participant</option>
    </select>
  );

  return (
    <div className="relative flex flex-col flex-1 min-h-0 overflow-hidden bg-[#F6FAFA]">

      {/* ── Locked Overlay: shown when no calendar info ── */}
      {hydrated && occurrences.length === 0 && (
        <div className="absolute inset-0 z-50 bg-white/80 backdrop-blur-[2px] flex items-center justify-center">
          <div className="flex flex-col items-center gap-4 text-center px-8 py-10 bg-white rounded-2xl border border-[#EDF2F7] shadow-xl max-w-sm w-full mx-4">
            <div className="w-14 h-14 rounded-full bg-[#F7FAFA] border border-[#EDF2F7] flex items-center justify-center">
              <Lock size={24} className="text-[#718096]" />
            </div>
            <div>
              <p className="text-[15px] font-bold text-[#181c1e]">Schedule not configured</p>
              <p className="text-[12px] text-[#718096] mt-1.5 leading-relaxed">
                Please set up the event schedule &amp; recurrence rule first.
                <br />
                The occurrences column requires calendar info.
              </p>
            </div>
            <button
              type="button"
              onClick={onBackToSetup}
              className="flex items-center gap-2 px-5 py-2 text-[13px] font-bold text-white bg-[#103633] rounded-md hover:bg-[#164844] transition-colors shadow-sm"
            >
              <CalendarDays size={14} />
              Go to Event Schedule
            </button>
          </div>
        </div>
      )}

      {/* ── Top Header Bar ── */}
      {!hideHeaderBreadcrumb ? (
        <div className="flex-shrink-0 px-8 pt-5 pb-4 bg-white border-b border-[#EDF2F7] shadow-2xs z-10">
          {/* Breadcrumb matching screenshot */}
          <div className="flex items-center gap-1.5 text-[12px] text-[#718096]">
            <button
              type="button"
              onClick={onBackToSetup}
              className="flex items-center gap-1 hover:text-[#103633] transition-colors"
            >
              <ArrowLeft size={13} />
              <span>Back to Event Schedule</span>
            </button>
            <span>•</span>
            <span className="text-[#718096]">Tournament &amp; Event Planning</span>
            <span>/</span>
            <span className="font-semibold text-[#181c1e] truncate">{eventName}</span>
          </div>

          {/* Title and Add Breakdown Button */}
          <div className="flex items-center justify-between mt-3">
            <h1 className="text-[20px] font-extrabold tracking-tight text-[#181c1e] uppercase">
              Budget Breakdown
            </h1>
            <div className="flex items-center gap-2">
              {!readOnly && (
              <button
                type="button"
                onClick={() => setShowAddBreakdownModal(true)}
                className="flex items-center gap-2 px-4 py-2 text-[12px] font-bold text-[#181c1e] bg-white border border-[#181c1e] rounded-md hover:bg-[#F8FAFA] shadow-2xs transition-all uppercase tracking-wider"
              >
                <FolderOpen size={14} />
                + Add Breakdown
              </button>
              )}
              <button
                type="button"
                id="save-breakdown-btn"
                onClick={handleSaveEventBreakdown}
                disabled={saveBudget.isPending}
                className={cn(
                  "flex items-center gap-2 px-5 py-2 text-[12px] font-bold text-white bg-[#103633] rounded-md hover:bg-[#164844] shadow-xs transition-all uppercase tracking-wider cursor-pointer",
                  saveBudget.isPending && "opacity-60 cursor-not-allowed"
                )}
              >
                {saveBudget.isPending ? (
                  <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Check size={14} strokeWidth={2.5} />
                )}
                Finish &amp; Save Event
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-shrink-0 px-8 py-3.5 bg-white border-b border-[#EDF2F7] flex items-center justify-between z-10">
          <div className="flex items-center gap-3">
            <h2 className="text-[17px] font-bold tracking-tight text-[#181c1e] uppercase">
              Budget Breakdown
            </h2>
            <span className="text-[12px] text-[#718096] font-medium">
              ({breakdowns.length} categories · {totalItemsCount} items)
            </span>
          </div>
          <div className="flex items-center gap-2">
            {!readOnly && (
            <button
              type="button"
              onClick={() => setShowAddBreakdownModal(true)}
              className="flex items-center gap-2 px-3.5 py-1.5 text-[12px] font-bold text-[#181c1e] bg-white border border-[#181c1e] rounded-md hover:bg-[#F8FAFA] shadow-2xs transition-all uppercase tracking-wider"
            >
              <FolderOpen size={13} />
              + Add Breakdown
            </button>
            )}
          </div>
        </div>
      )}

      {/* ── Sub-Controls Bar (DETAIL / SUMMARY & Expand/Collapse) ── */}
      <div className="flex-shrink-0 px-8 py-3 bg-white border-b border-[#EDF2F7] flex items-center justify-between select-none">
        {/* Left: Detail vs Summary Switcher */}
        <div className="flex items-center p-0.5 bg-[#EDF2F7] rounded-md">
          <button
            type="button"
            onClick={() => setViewMode('DETAIL')}
            className={cn(
              'flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold rounded tracking-wider uppercase transition-all',
              viewMode === 'DETAIL'
                ? 'bg-[#103633] text-white shadow-xs'
                : 'text-[#718096] hover:text-[#181c1e]'
            )}
          >
            <LayoutList size={13} />
            Detail
          </button>
          <button
            type="button"
            onClick={() => setViewMode('SUMMARY')}
            className={cn(
              'flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold rounded tracking-wider uppercase transition-all',
              viewMode === 'SUMMARY'
                ? 'bg-[#103633] text-white shadow-xs'
                : 'text-[#718096] hover:text-[#181c1e]'
            )}
          >
            <PieChart size={13} />
            Summary
          </button>
        </div>

        {/* Right: Expand all & Collapse all */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExpandAll}
            className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium text-[#718096] bg-white border border-[#E2E8F0] rounded-md hover:bg-[#F8FAFA] hover:text-[#181c1e] transition-colors"
          >
            <ChevronsUpDown size={13} />
            Expand all
          </button>
          <button
            type="button"
            onClick={handleCollapseAll}
            className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium text-[#718096] bg-white border border-[#E2E8F0] rounded-md hover:bg-[#F8FAFA] hover:text-[#181c1e] transition-colors"
          >
            <ChevronsUpDown size={13} className="rotate-90" />
            Collapse all
          </button>
        </div>
      </div>

      {/* ── Main Scrollable Content ── */}
      <div className="flex-1 overflow-y-auto px-8 py-6">
        {viewMode === 'DETAIL' ? (
          <div className="flex flex-col gap-4">
            {breakdowns.map((breakdown) => {
              const subtotal = breakdown.lineItems.reduce(
                (sum, item) => sum + item.total,
                0
              );

              return (
                <div
                  key={breakdown.id}
                  className="bg-white rounded-lg border border-[#E2E8F0] shadow-2xs overflow-hidden transition-all"
                >
                  {/* Breakdown Accordion Header */}
                  <div
                    className={cn(
                      'flex items-center justify-between px-4 py-3 bg-[#FAFCFC] cursor-pointer hover:bg-[#F1F5F5] select-none transition-colors border-b border-[#EDF2F7]',
                      !breakdown.isOpen && 'border-b-0',
                    )}
                    onClick={() => !renaming && toggleBreakdown(breakdown.id)}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-[#718096]">{breakdown.isOpen ? <ChevronDown size={17} /> : <ChevronRight size={17} />}</span>
                      <Folder size={16} className="text-[#103633] flex-shrink-0" />
                      {renaming?.id === breakdown.id ? (
                        <span className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                          <input
                            autoFocus
                            value={renaming.value}
                            onChange={(e) => setRenaming({ id: breakdown.id, value: e.target.value })}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') commitRename();
                              if (e.key === 'Escape') setRenaming(null);
                            }}
                            className="h-7 w-56 rounded border border-[#103633] bg-white px-2 text-[13px] font-bold uppercase tracking-wide text-[#181c1e] focus:outline-none focus:ring-1 focus:ring-[#103633]"
                          />
                          <button type="button" onClick={commitRename} className="p-1 rounded text-[#103633] hover:bg-[#E2E8F0]" title="Save name">
                            <Check size={14} />
                          </button>
                          <button type="button" onClick={() => setRenaming(null)} className="p-1 rounded text-[#718096] hover:bg-[#E2E8F0]" title="Cancel">
                            <X size={14} />
                          </button>
                        </span>
                      ) : (
                        <span className="group/name flex items-center gap-1.5 min-w-0">
                          <span className="text-[13px] font-bold tracking-wide uppercase text-[#181c1e] truncate">{breakdown.name}</span>
                          {!readOnly && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setRenaming({ id: breakdown.id, value: breakdown.name });
                              }}
                              className="p-1 rounded text-[#A0AEC0] opacity-0 group-hover/name:opacity-100 hover:text-[#103633] hover:bg-[#E2E8F0] transition-opacity"
                              title="Rename breakdown"
                            >
                              <Pencil size={12} />
                            </button>
                          )}
                        </span>
                      )}
                      <span className="text-[11px] font-medium text-[#718096] whitespace-nowrap">({breakdown.lineItems.length} ITEMS)</span>
                    </div>

                    <div className="flex items-center gap-4 flex-shrink-0">
                      <div className="text-[12px] font-medium text-[#718096]">
                        SUBTOTAL: <span className="font-extrabold text-[#181c1e] text-[13px]">{subtotal.toLocaleString('vi-VN')}</span> VND
                      </div>
                      <div className={cn('relative', readOnly && 'hidden')}>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setMenuOpenBreakdownId(menuOpenBreakdownId === breakdown.id ? null : breakdown.id);
                          }}
                          className="p-1 rounded text-[#718096] hover:text-[#181c1e] hover:bg-[#E2E8F0] transition-colors"
                        >
                          <MoreVertical size={16} />
                        </button>
                        {menuOpenBreakdownId === breakdown.id && (
                          <>
                            <div
                              className="fixed inset-0 z-20"
                              onClick={(e) => {
                                e.stopPropagation();
                                setMenuOpenBreakdownId(null);
                              }}
                            />
                            <div onClick={(e) => e.stopPropagation()} className="absolute right-0 top-7 w-48 bg-white rounded-md shadow-xl border border-[#EDF2F7] py-1 z-30">
                              <button
                                type="button"
                                onClick={() => {
                                  handleOpenAddLineItem(breakdown.id);
                                  setMenuOpenBreakdownId(null);
                                }}
                                className="w-full text-left px-3 py-2 text-[12px] font-medium text-[#181c1e] hover:bg-[#F7FAFA] flex items-center gap-2.5"
                              >
                                <Plus size={13} className="text-[#4A5568]" /> Add line item
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setRenaming({ id: breakdown.id, value: breakdown.name });
                                  setMenuOpenBreakdownId(null);
                                }}
                                className="w-full text-left px-3 py-2 text-[12px] font-medium text-[#181c1e] hover:bg-[#F7FAFA] flex items-center gap-2.5"
                              >
                                <Pencil size={13} className="text-[#4A5568]" /> Rename breakdown
                              </button>
                              <div className="my-1 border-t border-[#EDF2F7]" />
                              <button
                                type="button"
                                onClick={() => handleOpenDeleteBreakdown(breakdown)}
                                className="w-full text-left px-3 py-2 text-[12px] font-medium text-red-600 hover:bg-red-50 flex items-center gap-2.5"
                              >
                                <Trash2 size={13} className="text-red-500" /> Delete breakdown
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Breakdown Table Content when Open */}
                  {breakdown.isOpen && (
                    <div className="overflow-x-auto">
                      <div className="min-w-[1040px]">
                      {/* Table Column Header */}
                      <div className={cn('grid gap-3 px-4 py-2.5 bg-white border-b border-[#EDF2F7] text-[#718096] text-[10px] font-bold uppercase tracking-wider items-center', grid)}>
                        <div>#</div>
                        <div>Title</div>
                        <div>Description</div>
                        <div>Vendor</div>
                        {showParticipantDepend && <div className="text-center">Quantity type</div>}
                        <div className="text-center">Qty</div>
                        <div className="text-center">Sessions</div>
                        <div className="text-right">Unit price</div>
                        <div className="text-right pr-16">Total</div>
                      </div>

                      {/* Rows (read-only; the pencil opens the form on that row) */}
                      <div className="divide-y divide-[#F1F5F5]">
                        {breakdown.lineItems.map((item, idx) =>
                          lineForm && lineForm.breakdownId === breakdown.id && lineForm.itemId === item.id ? (
                            <div key={item.id}>{lineFormRow(breakdown.id, idx + 1)}</div>
                          ) : (
                            <div key={item.id} className={cn('grid gap-3 px-4 min-h-[56px] py-2 bg-white hover:bg-[#F9FCFC] items-center text-[12px] text-[#181c1e] group', grid)}>
                              <div className="font-mono text-[11px] text-[#718096]">{String(idx + 1).padStart(2, '0')}</div>
                              <div className="font-bold text-[13px] leading-snug truncate" title={item.title}>
                                {item.title}
                              </div>
                              <div className="text-[#4A5568] leading-snug line-clamp-2">{item.description || '—'}</div>
                              <div className="min-w-0">
                                {item.vendor ? (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#EDF2F7] text-[11px] font-medium text-[#4A5568] max-w-full">
                                    <Store size={12} className="text-[#718096] flex-shrink-0" />
                                    <span className="truncate">{item.vendor}</span>
                                  </span>
                                ) : (
                                  <span className="text-[#A0AEC0]">—</span>
                                )}
                              </div>
                              {showParticipantDepend && (
                                <div className="text-center">
                                  <span
                                    className={cn(
                                      'inline-block rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide',
                                      item.quantityMode === 'PER_PARTICIPANT' ? 'bg-[#E6F4EA] text-[#0B6B38]' : 'bg-[#EDF2F7] text-[#4A5568]',
                                    )}
                                  >
                                    {item.quantityMode === 'PER_PARTICIPANT' ? 'Per participant' : 'Fixed'}
                                  </span>
                                </div>
                              )}
                              <div className="text-center leading-tight">
                                <div className="font-bold text-[13px]">{item.quantity.toLocaleString('vi-VN')}</div>
                                {item.quantityMode === 'PER_PARTICIPANT' && (
                                  <div className="text-[9px] font-semibold text-[#0B6B38]">
                                    × {participants} = {unitsPerSession(item.quantityMode, item.quantity, participants).toLocaleString('vi-VN')}
                                  </div>
                                )}
                              </div>
                              {sessionsCell(breakdown.id, item)}
                              <div className="text-right font-medium text-[13px]">{item.unitPrice.toLocaleString('vi-VN')}</div>
                              <div className="flex items-center justify-end gap-1">
                                <span className="font-bold text-[13px] mr-1">{item.total.toLocaleString('vi-VN')}</span>
                                {!readOnly && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => handleOpenEditLineItem(breakdown.id, item)}
                                      disabled={Boolean(lineForm)}
                                      className="p-1.5 rounded text-[#718096] hover:text-[#103633] hover:bg-[#EEF5F4] disabled:opacity-30"
                                      title="Edit item"
                                    >
                                      <Pencil size={13} />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteLineItem(breakdown.id, item.id)}
                                      className="p-1.5 rounded text-[#A0AEC0] hover:text-red-500 hover:bg-red-50"
                                      title="Delete item"
                                    >
                                      <Trash2 size={13} />
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                          ),
                        )}
                        {breakdown.lineItems.length === 0 && !(lineForm?.breakdownId === breakdown.id) && (
                          <div className="py-6 px-4 text-center text-[12px] text-[#A0AEC0] italic bg-[#FAFCFC]">
                            No items in this breakdown yet. Click &quot;+ Add line item&quot; below to add an expense item.
                          </div>
                        )}
                      </div>

                      {/* Form for a new line */}
                      {lineForm && lineForm.breakdownId === breakdown.id && lineForm.itemId === null && lineFormRow(breakdown.id, breakdown.lineItems.length + 1)}
                      </div>

                      {/* Add line item button at bottom of each breakdown table */}
                      <div className={cn('px-4 py-2.5 bg-white border-t border-[#EDF2F7]', readOnly && 'hidden')}>
                        <button
                          type="button"
                          onClick={() => handleOpenAddLineItem(breakdown.id)}
                          disabled={Boolean(lineForm)}
                          className="flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium text-[#103633] hover:bg-[#EEF5F4] rounded-md transition-colors disabled:opacity-40"
                        >
                          <Plus size={13} className="stroke-[2.5]" />
                          Add line item
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          /* ── SUMMARY VIEW (Grid cards sorted descending by spend) ── */
          <div className="bg-white rounded-lg border border-[#E2E8F0] shadow-sm p-6">
            <h2 className="text-[16px] font-bold text-[#181c1e] mb-4 uppercase tracking-wider">
              Budget Distribution Overview
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              {sortedBreakdownSummaries.map(({ group: b, subtotal: sub, pct: pctNum }) => {
                const pct = pctNum.toFixed(1);
                return (
                  <div
                    key={b.id}
                    className="p-4 rounded-lg border border-[#EDF2F7] bg-[#FAFCFC] hover:border-[#CBD5E0] transition-colors"
                  >
                    <div className="flex items-center gap-2 text-[#103633] mb-1">
                      <Folder size={14} />
                      <span className="text-[12px] font-bold truncate">{b.name}</span>
                    </div>
                    <div className="text-[18px] font-extrabold text-[#181c1e] my-1">
                      {sub.toLocaleString('vi-VN')} <span className="text-[11px] font-normal text-[#718096]">VND</span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[#718096] mt-2">
                      <span>{b.lineItems.length} items</span>
                      <span className="font-bold text-[#103633]">{pct}%</span>
                    </div>
                    <div className="w-full bg-[#EDF2F7] rounded-full h-1.5 mt-1.5 overflow-hidden">
                      <div
                        className="bg-[#103633] h-1.5 rounded-full"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="p-4 rounded-lg bg-[#F0F6F5] border border-[#103633]/20 flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold text-[#103633] uppercase tracking-wider block">
                  Total Planned Budget
                </span>
                <span className="text-[24px] font-extrabold text-[#103633]">
                  {grandTotal.toLocaleString('vi-VN')} <span className="text-[14px] font-semibold">VND</span>
                </span>
              </div>
              <div className="text-right text-[12px] text-[#4A5568]">
                <div>Total Categories: <strong className="text-[#103633]">{breakdowns.length}</strong></div>
                <div>Total Line Items: <strong className="text-[#103633]">{totalItemsCount}</strong></div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── Bottom Fixed Action Bar ── */}
      <div className="flex-shrink-0 px-8 py-3.5 bg-white border-t border-[#EDF2F7] flex items-center justify-between z-10 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="text-[12px] text-[#718096]">
            Total Estimated Budget:{' '}
            <span className="font-extrabold text-[#103633] text-[15px]">
              {grandTotal.toLocaleString('vi-VN')}
            </span>{' '}
            VND
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Cancel button */}
          <button
            type="button"
            onClick={onBackToSetup}
            className="flex items-center gap-1.5 px-5 py-2.5 text-[12px] font-semibold text-[#718096] bg-white border border-[#E2E8F0] rounded-md hover:bg-[#F8FAFA] hover:text-[#181c1e] transition-colors"
          >
            <X size={14} />
            Cancel
          </button>

          {/* Confirm & Return Button */}
          <button
            type="button"
            onClick={handleSaveEventBreakdown}
            disabled={readOnly || saveBudget.isPending}
            title={readOnly ? 'This plan has been submitted and can no longer be edited' : undefined}
            className={cn(
              'flex items-center gap-2 px-6 py-2.5 text-[13px] font-bold text-white rounded-md shadow-sm transition-all',
              readOnly ? 'bg-[#A0AEC0] cursor-not-allowed' : 'bg-[#103633] hover:bg-[#164844] hover:shadow',
            )}
          >
            <Check size={15} />
            {saveBudget.isPending ? 'Saving…' : 'Save Budget & Return to Setup Plan'}
          </button>
        </div>
      </div>

      {/* ── Modal: Create New Breakdown Group ── */}
      {showAddBreakdownModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="w-full max-w-md bg-white rounded-xl shadow-2xl border border-[#EDF2F7] overflow-hidden flex flex-col animate-in zoom-in-95 duration-150">
            <div className="px-6 py-4 border-b border-[#EDF2F7] flex items-center justify-between bg-[#FAFCFC]">
              <h3 className="text-[15px] font-bold text-[#181c1e]">
                Create New Budget Breakdown
              </h3>
              <button
                type="button"
                onClick={() => setShowAddBreakdownModal(false)}
                className="p-1 text-[#718096] hover:text-[#181c1e] rounded"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-6 flex flex-col gap-4">
              <div>
                <label className="block text-[12px] font-semibold text-[#4A5568] mb-1.5">
                  Breakdown name <span className="text-red-500">*</span>
                </label>
                <input
                  autoFocus
                  type="text"
                  maxLength={100}
                  placeholder="e.g. MARKETING & PROMOTION, TRANSPORTATION, SECURITY…"
                  value={newBreakdownName}
                  onChange={(e) => setNewBreakdownName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleCreateBreakdown();
                  }}
                  className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-[13px] text-[#181c1e] focus:outline-none focus:ring-2 focus:ring-[#103633]/20 focus:border-[#103633]"
                />
                <p className="text-[11px] text-[#718096] mt-1.5">
                  Create the category first, then add individual line items within it.
                </p>
              </div>
            </div>

            <div className="px-6 py-3.5 border-t border-[#EDF2F7] bg-[#FAFCFC] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddBreakdownModal(false)}
                className="px-4 py-2 text-[12px] font-medium text-[#718096] border border-[#E2E8F0] rounded-md hover:bg-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCreateBreakdown}
                disabled={!newBreakdownName.trim() || createBreakdown.isPending}
                className={cn(
                  'px-5 py-2 text-[12px] font-bold text-white rounded-md shadow-xs transition-colors',
                  newBreakdownName.trim()
                    ? 'bg-[#103633] hover:bg-[#164844]'
                    : 'bg-[#A0AEC0] cursor-not-allowed'
                )}
              >
                {createBreakdown.isPending ? 'Creating…' : 'Create Breakdown'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal: Confirm Delete Breakdown ── */}
      {deletingBreakdown && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="w-full max-w-md bg-white rounded-xl shadow-2xl border border-[#EDF2F7] overflow-hidden animate-in zoom-in-95 duration-150">
            <div className="px-6 py-4 border-b border-[#EDF2F7] flex items-center justify-between bg-red-50/50">
              <div className="flex items-center gap-2 text-red-600">
                <Trash2 size={16} />
                <h3 className="text-[15px] font-bold">
                  Delete Breakdown
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDeletingBreakdown(null)}
                className="p-1 text-[#718096] hover:text-[#181c1e] rounded"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-6 flex flex-col gap-2.5">
              <p className="text-[13px] text-[#181c1e]">
                Are you sure you want to delete <strong className="text-[#103633]">"{deletingBreakdown.name}"</strong>?
              </p>
              {deletingBreakdown.count > 0 ? (
                <p className="text-[12px] text-red-600 bg-red-50 p-2.5 rounded-md border border-red-100">
                  ⚠️ This action will permanently remove all <strong>{deletingBreakdown.count}</strong> line item(s) associated with this breakdown category.
                </p>
              ) : (
                <p className="text-[12px] text-[#718096]">
                  This breakdown category currently has no line items.
                </p>
              )}
            </div>

            <div className="px-6 py-3.5 border-t border-[#EDF2F7] bg-[#FAFCFC] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingBreakdown(null)}
                className="px-4 py-2 text-[12px] font-medium text-[#718096] border border-[#E2E8F0] rounded-md hover:bg-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteBreakdown}
                className="px-5 py-2 text-[12px] font-bold text-white bg-red-600 hover:bg-red-700 rounded-md shadow-xs transition-colors"
              >
                Delete Breakdown
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
