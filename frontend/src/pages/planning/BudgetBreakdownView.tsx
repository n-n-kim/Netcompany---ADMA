import { useState, useEffect, useCallback } from 'react';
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
import {
  useGetItemBreakdowns,
  useGetEventItems,
  useUpdateEventItems,
  useUpdateItemSelections,
} from '@/features/budget-planning';

export interface Occurrence {
  id: string;
  /** Display label e.g. "Mon, Jan 5, 2026" */
  date: string;
}

export interface BudgetLineItem {
  id: string;
  lineNo: number;
  title: string;
  titleVi?: string;
  description: string;
  vendor?: string;
  dependOnParticipant: boolean;
  quantity: number;
  unitPrice: number;
  total: number;
  /**
   * IDs of checked occurrences.
   * undefined = all occurrences are selected (default).
   */
  selectedOccurrenceIds?: string[];
}

export interface BudgetBreakdownGroup {
  id: string;
  name: string;
  isOpen: boolean;
  lineItems: BudgetLineItem[];
}

export interface BudgetBreakdownViewProps {
  eventId?: string;
  eventName?: string;
  onBackToSetup: () => void;
  onConfirm: () => void;
  availableVendors?: string[];
  hideHeaderBreadcrumb?: boolean;
  /** When false (e.g. Annual Purchases), hide the 'Depend on Participant' column and inputs */
  showParticipantDepend?: boolean;
  /**
   * Calendar occurrences (sessions).
   * - `undefined` → no calendar info yet → budget breakdown shows locked overlay.
   * - `[]` or non-empty → breakdown is editable; occurrences column is active.
   */
  occurrences?: Occurrence[];
  onRegisterSave?: (saveFn: () => Promise<void>) => void;
}

export function BudgetBreakdownView({
  eventId,
  eventName = '',
  onBackToSetup,
  onConfirm,
  availableVendors = [],
  hideHeaderBreadcrumb = false,
  showParticipantDepend = true,
  occurrences,
  onRegisterSave,
}: BudgetBreakdownViewProps) {
  // ── Queries & Mutations ──
  const { data: standardBreakdowns } = useGetItemBreakdowns('EVENT');
  const { data: existingEventData } = useGetEventItems(eventId);
  const updateEventItemsMutation = useUpdateEventItems();
  const updateItemSelectionsMutation = useUpdateItemSelections();

  // ── View Mode: Detail vs Summary ──
  const [viewMode, setViewMode] = useState<'DETAIL' | 'SUMMARY'>('DETAIL');

  // ── Breakdown Groups State ──
  const [breakdowns, setBreakdowns] = useState<BudgetBreakdownGroup[]>([]);

  // ── Modals State ──
  const [showAddBreakdownModal, setShowAddBreakdownModal] = useState(false);
  const [newBreakdownName, setNewBreakdownName] = useState('');

  const [activeBreakdownIdForLineItem, setActiveBreakdownIdForLineItem] = useState<string | null>(null);
  const [newLineItem, setNewLineItem] = useState({
    title: '',
    titleVi: '',
    description: '',
    vendor: availableVendors[0] || '',
    customVendor: '',
    dependOnParticipant: false,
    quantity: 1,
    unitPrice: 0,
  });

  const [menuOpenBreakdownId, setMenuOpenBreakdownId] = useState<string | null>(null);
  const [renamingBreakdown, setRenamingBreakdown] = useState<{ id: string; name: string } | null>(null);
  const [deletingBreakdown, setDeletingBreakdown] = useState<{ id: string; name: string; count: number } | null>(null);

  // ── Calculations ──
  const grandTotal = breakdowns.reduce(
    (total, group) => total + group.lineItems.reduce((sub, item) => sub + item.total, 0),
    0
  );

  const totalItemsCount = breakdowns.reduce(
    (acc, group) => acc + group.lineItems.length,
    0
  );

  // ── Sync with existing items from backend if loaded ──
  useEffect(() => {
    if (existingEventData?.breakdowns && existingEventData.breakdowns.length > 0) {
      setBreakdowns(
        existingEventData.breakdowns.map((bg) => ({
          id: bg.breakdownId,
          name: bg.breakdownName.toUpperCase(),
          isOpen: true,
          lineItems: bg.items.map((it, idx) => ({
            id: it.id,
            lineNo: idx + 1,
            title: it.title,
            description: it.description || '',
            vendor: it.vendorName || undefined,
            dependOnParticipant: it.dependsOnParticipant,
            quantity: it.quantity,
            unitPrice: it.unitPrice,
            total: it.quantity * it.unitPrice,
          })),
        }))
      );
    }
  }, [existingEventData]);

  // ── Save Handler for Event Budget Breakdown ──
  const handleSaveEventBreakdown = useCallback(async () => {
    if (!eventId) {
      onConfirm();
      return;
    }

    try {
      const itemsPayload = breakdowns.flatMap((group, gIdx) => {
        const matched = standardBreakdowns?.find(
          (b) => b.name.toLowerCase() === group.name.toLowerCase()
        );
        const breakdownId =
          matched?.id ||
          (standardBreakdowns && standardBreakdowns.length > 0
            ? standardBreakdowns[gIdx % standardBreakdowns.length].id
            : group.id);

        return group.lineItems.map((item, iIdx) => ({
          breakdownId,
          title: item.title,
          description: item.description || null,
          dependsOnParticipant: Boolean(item.dependOnParticipant),
          quantity: Number(item.quantity) || 1,
          unitPrice: Number(item.unitPrice) || 0,
          sortOrder: gIdx * 100 + iIdx,
        }));
      });

      await updateEventItemsMutation.mutateAsync({
        eventId,
        body: { items: itemsPayload },
      });

      toast.success('Event budget items saved successfully!');
      onConfirm();
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Failed to save event budget items.';
      toast.error(Array.isArray(msg) ? msg.join(', ') : msg);
    }
  }, [eventId, breakdowns, standardBreakdowns, updateEventItemsMutation, onConfirm]);

  useEffect(() => {
    onRegisterSave?.(handleSaveEventBreakdown);
  }, [handleSaveEventBreakdown, onRegisterSave]);

  const sortedBreakdownSummaries = [...breakdowns]
    .map((group) => {
      const subtotal = group.lineItems.reduce((acc, item) => acc + item.total, 0);
      const pct = grandTotal > 0 ? (subtotal / grandTotal) * 100 : 0;
      return {
        group,
        subtotal,
        pct,
      };
    })
    .sort((a, b) => b.subtotal - a.subtotal);

  // ── Accordion Handlers ──
  const toggleBreakdown = (id: string) => {
    setBreakdowns((prev) =>
      prev.map((b) => (b.id === id ? { ...b, isOpen: !b.isOpen } : b))
    );
  };

  const handleExpandAll = () => {
    setBreakdowns((prev) => prev.map((b) => ({ ...b, isOpen: true })));
  };

  const handleCollapseAll = () => {
    setBreakdowns((prev) => prev.map((b) => ({ ...b, isOpen: false })));
  };

  // ── Breakdown CRUD ──
  const handleCreateBreakdown = () => {
    const trimmed = newBreakdownName.trim();
    if (!trimmed) return;
    const newGroup: BudgetBreakdownGroup = {
      id: `breakdown-${Date.now()}`,
      name: trimmed.toUpperCase(),
      isOpen: true,
      lineItems: [],
    };
    setBreakdowns((prev) => [...prev, newGroup]);
    setNewBreakdownName('');
    setShowAddBreakdownModal(false);
  };

  const handleOpenRenameBreakdown = (group: BudgetBreakdownGroup) => {
    setRenamingBreakdown({ id: group.id, name: group.name });
    setMenuOpenBreakdownId(null);
  };

  const handleSaveRenameBreakdown = () => {
    if (!renamingBreakdown || !renamingBreakdown.name.trim()) return;
    setBreakdowns((prev) =>
      prev.map((b) =>
        b.id === renamingBreakdown.id
          ? { ...b, name: renamingBreakdown.name.trim().toUpperCase() }
          : b
      )
    );
    setRenamingBreakdown(null);
  };

  const handleOpenDeleteBreakdown = (group: BudgetBreakdownGroup) => {
    setDeletingBreakdown({ id: group.id, name: group.name, count: group.lineItems.length });
    setMenuOpenBreakdownId(null);
  };

  const handleConfirmDeleteBreakdown = () => {
    if (!deletingBreakdown) return;
    setBreakdowns((prev) => prev.filter((b) => b.id !== deletingBreakdown.id));
    setDeletingBreakdown(null);
  };

  // ── Line Item CRUD (Inline Simulated Row) ──
  const handleOpenAddLineItem = (breakdownId: string) => {
    // Automatically ensure the breakdown is open so the inline input is visible
    setBreakdowns((prev) =>
      prev.map((b) => (b.id === breakdownId ? { ...b, isOpen: true } : b))
    );
    setActiveBreakdownIdForLineItem(breakdownId);
    setNewLineItem({
      title: '',
      titleVi: '',
      description: '',
      vendor: availableVendors[0] || '',
      customVendor: '',
      dependOnParticipant: false,
      quantity: 1,
      unitPrice: 1000000,
    });
  };

  const handleSaveLineItem = () => {
    if (!activeBreakdownIdForLineItem || !newLineItem.title.trim()) return;

    const vendorToUse = newLineItem.customVendor.trim()
      ? newLineItem.customVendor.trim()
      : newLineItem.vendor === 'custom'
        ? 'Custom Vendor'
        : newLineItem.vendor;

    const qty = Math.max(1, Number(newLineItem.quantity) || 1);
    const price = Math.max(0, Number(newLineItem.unitPrice) || 0);

    const targetGroup = breakdowns.find((b) => b.id === activeBreakdownIdForLineItem);
    const nextLineNo = (targetGroup ? targetGroup.lineItems.length : 0) + 1;

    const item: BudgetLineItem = {
      id: `item-${Date.now()}`,
      lineNo: nextLineNo,
      title: newLineItem.title.trim(),
      titleVi: newLineItem.titleVi.trim() || undefined,
      description: newLineItem.description.trim() || 'Additional expense line item',
      vendor: vendorToUse || 'Direct Booking',
      dependOnParticipant: newLineItem.dependOnParticipant,
      quantity: qty,
      unitPrice: price,
      total: qty * price,
    };

    setBreakdowns((prev) =>
      prev.map((b) =>
        b.id === activeBreakdownIdForLineItem
          ? { ...b, lineItems: [...b.lineItems, item], isOpen: true }
          : b
      )
    );

    setActiveBreakdownIdForLineItem(null);
  };

  const handleDeleteLineItem = (breakdownId: string, itemId: string) => {
    setBreakdowns((prev) =>
      prev.map((b) =>
        b.id === breakdownId
          ? { ...b, lineItems: b.lineItems.filter((i) => i.id !== itemId) }
          : b
      )
    );
  };

  const handleToggleParticipantDepend = (breakdownId: string, itemId: string) => {
    setBreakdowns((prev) =>
      prev.map((b) =>
        b.id === breakdownId
          ? {
            ...b,
            lineItems: b.lineItems.map((i) =>
              i.id === itemId
                ? { ...i, dependOnParticipant: !i.dependOnParticipant }
                : i
            ),
          }
          : b
      )
    );
  };

  // ── Occurrence Picker State ──
  const [occurrencePickerKey, setOccurrencePickerKey] = useState<string | null>(null);

  const handleToggleOccurrence = (breakdownId: string, itemId: string, occId: string) => {
    const allIds = occurrences?.map((o) => o.id) ?? [];
    setBreakdowns((prev) =>
      prev.map((b) =>
        b.id !== breakdownId
          ? b
          : {
              ...b,
              lineItems: b.lineItems.map((item) => {
                if (item.id !== itemId) return item;
                const current = item.selectedOccurrenceIds ?? allIds;
                const isSelected = current.includes(occId);
                return {
                  ...item,
                  selectedOccurrenceIds: isSelected
                    ? current.filter((id) => id !== occId)
                    : [...current, occId],
                };
              }),
            }
      )
    );
  };

  const handleSelectAllOccurrences = (breakdownId: string, itemId: string) => {
    const allIds = occurrences?.map((o) => o.id) ?? [];
    setBreakdowns((prev) =>
      prev.map((b) =>
        b.id !== breakdownId
          ? b
          : {
              ...b,
              lineItems: b.lineItems.map((item) =>
                item.id !== itemId ? item : { ...item, selectedOccurrenceIds: allIds }
              ),
            }
      )
    );
  };

  const handleClearOccurrences = (breakdownId: string, itemId: string) => {
    setBreakdowns((prev) =>
      prev.map((b) =>
        b.id !== breakdownId
          ? b
          : {
              ...b,
              lineItems: b.lineItems.map((item) =>
                item.id !== itemId ? item : { ...item, selectedOccurrenceIds: [] }
              ),
            }
      )
    );
  };

  return (
    <div className="relative flex flex-col flex-1 min-h-0 overflow-hidden bg-[#F6FAFA]">

      {/* ── Locked Overlay: shown when no calendar info ── */}
      {occurrences === undefined && (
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
              <button
                type="button"
                onClick={() => setShowAddBreakdownModal(true)}
                className="flex items-center gap-2 px-4 py-2 text-[12px] font-bold text-[#181c1e] bg-white border border-[#181c1e] rounded-md hover:bg-[#F8FAFA] shadow-2xs transition-all uppercase tracking-wider"
              >
                <FolderOpen size={14} />
                + Add Breakdown
              </button>
              <button
                type="button"
                id="save-breakdown-btn"
                onClick={handleSaveEventBreakdown}
                disabled={updateEventItemsMutation.isPending}
                className={cn(
                  "flex items-center gap-2 px-5 py-2 text-[12px] font-bold text-white bg-[#103633] rounded-md hover:bg-[#164844] shadow-xs transition-all uppercase tracking-wider cursor-pointer",
                  updateEventItemsMutation.isPending && "opacity-60 cursor-not-allowed"
                )}
              >
                {updateEventItemsMutation.isPending ? (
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
            <button
              type="button"
              onClick={() => setShowAddBreakdownModal(true)}
              className="flex items-center gap-2 px-3.5 py-1.5 text-[12px] font-bold text-[#181c1e] bg-white border border-[#181c1e] rounded-md hover:bg-[#F8FAFA] shadow-2xs transition-all uppercase tracking-wider"
            >
              <FolderOpen size={13} />
              + Add Breakdown
            </button>
            <button
              type="button"
              id="save-breakdown-sub-btn"
              onClick={handleSaveEventBreakdown}
              disabled={updateEventItemsMutation.isPending}
              className={cn(
                "flex items-center gap-2 px-4 py-1.5 text-[12px] font-bold text-white bg-[#103633] rounded-md hover:bg-[#164844] shadow-xs transition-all uppercase tracking-wider cursor-pointer",
                updateEventItemsMutation.isPending && "opacity-60 cursor-not-allowed"
              )}
            >
              {updateEventItemsMutation.isPending ? (
                <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <Check size={13} strokeWidth={2.5} />
              )}
              Finish &amp; Save
            </button>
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
                      !breakdown.isOpen && 'border-b-0'
                    )}
                    onClick={() => toggleBreakdown(breakdown.id)}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <button
                        type="button"
                        className="text-[#718096] hover:text-[#181c1e] transition-colors"
                      >
                        {breakdown.isOpen ? (
                          <ChevronDown size={17} />
                        ) : (
                          <ChevronRight size={17} />
                        )}
                      </button>
                      <Folder size={16} className="text-[#103633] flex-shrink-0" />
                      <span className="text-[13px] font-bold tracking-wide uppercase text-[#181c1e] truncate">
                        {breakdown.name}
                      </span>
                      <span className="text-[11px] font-medium text-[#718096] whitespace-nowrap">
                        ({breakdown.lineItems.length} ITEMS)
                      </span>
                    </div>

                    <div className="flex items-center gap-4 flex-shrink-0">
                      <div className="text-[12px] font-medium text-[#718096]">
                        SUBTOTAL:{' '}
                        <span className="font-extrabold text-[#181c1e] text-[13px]">
                          {subtotal.toLocaleString('vi-VN')}
                        </span>{' '}
                        VND
                      </div>

                      {/* Three-dots menu */}
                      <div className="relative">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setMenuOpenBreakdownId(
                              menuOpenBreakdownId === breakdown.id ? null : breakdown.id
                            );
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
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="absolute right-0 top-7 w-48 bg-white rounded-md shadow-xl border border-[#EDF2F7] py-1 z-30 animate-in fade-in zoom-in-95 duration-100"
                            >
                              <button
                                type="button"
                                onClick={() => handleOpenRenameBreakdown(breakdown)}
                                className="w-full text-left px-3 py-2 text-[12px] font-medium text-[#181c1e] hover:bg-[#F7FAFA] flex items-center gap-2.5 transition-colors"
                              >
                                <Pencil size={13} className="text-[#4A5568]" />
                                Rename breakdown
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  handleOpenAddLineItem(breakdown.id);
                                  setMenuOpenBreakdownId(null);
                                }}
                                className="w-full text-left px-3 py-2 text-[12px] font-medium text-[#181c1e] hover:bg-[#F7FAFA] flex items-center gap-2.5 transition-colors"
                              >
                                <Plus size={13} className="text-[#4A5568]" />
                                Add line item
                              </button>
                              <div className="my-1 border-t border-[#EDF2F7]" />
                              <button
                                type="button"
                                onClick={() => handleOpenDeleteBreakdown(breakdown)}
                                className="w-full text-left px-3 py-2 text-[12px] font-medium text-red-600 hover:bg-red-50 flex items-center gap-2.5 transition-colors"
                              >
                                <Trash2 size={13} className="text-red-500" />
                                Delete breakdown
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
                      {/* Table Column Header */}
                      <div
                        className={cn(
                          'grid gap-2 px-4 py-2.5 bg-white border-b border-[#EDF2F7] text-[#718096] text-[10px] font-bold uppercase tracking-wider items-center',
                          showParticipantDepend
                            ? 'grid-cols-[40px_2.2fr_2fr_1.6fr_140px_60px_120px_120px]'
                            : 'grid-cols-[40px_2.4fr_2fr_1.6fr_70px_120px_120px]'
                        )}
                      >
                        <div>#</div>
                        <div>TITLE</div>
                        <div>DESCRIPTION</div>
                        <div>VENDOR</div>
                        {showParticipantDepend && (
                          <div className="text-center leading-tight">
                            DEPEND ON<br />PARTICIPANT
                          </div>
                        )}
                        <div className="text-center">QTY</div>
                        <div className="text-right">UNIT PRICE</div>
                        <div className="text-right">TOTAL</div>
                      </div>

                      {/* Table Rows */}
                      {breakdown.lineItems.length > 0 ? (
                        <div className="divide-y divide-[#F1F5F5]">
                          {breakdown.lineItems.map((item, idx) => (
                            <div
                              key={item.id}
                              className={cn(
                                'grid gap-2 px-4 py-3 bg-white hover:bg-[#F9FCFC] items-center text-[12px] text-[#181c1e] transition-colors group',
                                showParticipantDepend
                                  ? 'grid-cols-[40px_2.2fr_2fr_1.6fr_140px_60px_120px_120px]'
                                  : 'grid-cols-[40px_2.4fr_2fr_1.6fr_70px_120px_120px]'
                              )}
                            >
                              {/* # */}
                              <div className="font-mono text-[11px] text-[#718096]">
                                {String(item.lineNo || idx + 1).padStart(2, '0')}
                              </div>

                              {/* TITLE & SUBTITLE */}
                              <div className="pr-2">
                                <div className="font-bold text-[13px] text-[#181c1e] leading-snug">
                                  {item.title}
                                </div>
                                {item.titleVi && (
                                  <div className="text-[11px] text-[#718096] leading-tight mt-0.5">
                                    {item.titleVi}
                                  </div>
                                )}
                              </div>

                              {/* DESCRIPTION */}
                              <div className="text-[#4A5568] text-[12px] leading-relaxed pr-2">
                                {item.description}
                              </div>

                              {/* VENDOR */}
                              <div>
                                {item.vendor && (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#EDF2F7] text-[11px] font-medium text-[#4A5568] max-w-full truncate shadow-2xs">
                                    <Store size={12} className="text-[#718096] flex-shrink-0" />
                                    <span className="truncate">{item.vendor}</span>
                                  </span>
                                )}
                              </div>

                              {/* DEPEND ON PARTICIPANT (Interactive Checkbox) */}
                              {showParticipantDepend && (
                                <div className="flex justify-center">
                                  <button
                                    type="button"
                                    onClick={() => handleToggleParticipantDepend(breakdown.id, item.id)}
                                    className={cn(
                                      'w-4 h-4 rounded flex items-center justify-center transition-all',
                                      item.dependOnParticipant
                                        ? 'bg-[#0B6B38] text-white shadow-2xs'
                                        : 'border border-[#CBD5E0] bg-white hover:border-[#718096]'
                                    )}
                                  >
                                    {item.dependOnParticipant && <Check size={11} strokeWidth={3} />}
                                  </button>
                                </div>
                              )}

                              {/* QTY */}
                              <div className="text-center font-bold text-[13px] text-[#181c1e]">
                                {item.quantity.toLocaleString('vi-VN')}
                              </div>

                              {/* UNIT PRICE */}
                              <div className="text-right font-medium text-[13px] text-[#181c1e]">
                                {item.unitPrice.toLocaleString('vi-VN')}
                              </div>

                              {/* TOTAL */}
                              <div className="text-right font-bold text-[13px] text-[#181c1e] flex items-center justify-end gap-1.5">
                                <span>{item.total.toLocaleString('vi-VN')}</span>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteLineItem(breakdown.id, item.id)}
                                  className="opacity-0 group-hover:opacity-100 p-1 text-[#A0AEC0] hover:text-red-500 rounded transition-all"
                                  title="Delete item"
                                >
                                  <Trash2 size={12} />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="py-6 px-4 text-center text-[12px] text-[#A0AEC0] italic bg-[#FAFCFC]">
                          No items in this breakdown yet. Click &quot;+ Add line item&quot; below to add an expense item.
                        </div>
                      )}

                      {/* Inline Simulated Input Row when adding an item */}
                      {activeBreakdownIdForLineItem === breakdown.id && (
                        <div
                          className={cn(
                            'grid gap-2 px-4 py-3 bg-[#F0F7F6] border-y-2 border-[#103633]/30 items-start text-[12px] animate-in fade-in duration-150',
                            showParticipantDepend
                              ? 'grid-cols-[40px_2.2fr_2fr_1.6fr_140px_60px_120px_120px]'
                              : 'grid-cols-[40px_2.4fr_2fr_1.6fr_70px_120px_120px]'
                          )}
                        >
                          {/* # */}
                          <div className="font-mono text-[11px] text-[#103633] font-bold pt-2">
                            {String(breakdown.lineItems.length + 1).padStart(2, '0')}
                          </div>

                          {/* TITLE */}
                          <div className="pr-1 pt-0.5">
                            <input
                              autoFocus
                              type="text"
                              placeholder="Item Title *"
                              value={newLineItem.title}
                              onChange={(e) => setNewLineItem((p) => ({ ...p, title: e.target.value }))}
                              className="w-full bg-white rounded border border-[#CBD5E0] px-2.5 py-1.5 text-[12px] font-semibold text-[#181c1e] focus:outline-none focus:border-[#103633] focus:ring-1 focus:ring-[#103633]"
                            />
                          </div>

                          {/* DESCRIPTION */}
                          <div className="pr-1 pt-0.5">
                            <textarea
                              rows={2}
                              placeholder="Description / operational notes…"
                              value={newLineItem.description}
                              onChange={(e) => setNewLineItem((p) => ({ ...p, description: e.target.value }))}
                              className="w-full bg-white rounded border border-[#CBD5E0] px-2 py-1.5 text-[11px] text-[#4A5568] focus:outline-none focus:border-[#103633] resize-none"
                            />
                          </div>

                          {/* VENDOR */}
                          <div className="flex flex-col gap-1">
                            <select
                              value={newLineItem.vendor}
                              onChange={(e) => setNewLineItem((p) => ({ ...p, vendor: e.target.value }))}
                              className="w-full bg-white rounded border border-[#CBD5E0] px-2 py-1.5 text-[11px] text-[#181c1e] focus:outline-none focus:border-[#103633]"
                            >
                              {availableVendors.map((v) => (
                                <option key={v} value={v}>
                                  {v}
                                </option>
                              ))}
                              <option value="custom">+ Other Vendor…</option>
                            </select>
                            {newLineItem.vendor === 'custom' && (
                              <input
                                type="text"
                                placeholder="New vendor name…"
                                value={newLineItem.customVendor}
                                onChange={(e) => setNewLineItem((p) => ({ ...p, customVendor: e.target.value }))}
                                className="w-full bg-white rounded border border-[#CBD5E0] px-2 py-1 text-[11px] text-[#181c1e] focus:outline-none focus:border-[#103633]"
                              />
                            )}
                          </div>

                          {/* DEPEND ON PARTICIPANT (Interactive Checkbox) */}
                          {showParticipantDepend && (
                            <div className="flex flex-col items-center justify-center pt-1.5 gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setNewLineItem((p) => {
                                    const nextDepend = !p.dependOnParticipant;
                                    return {
                                      ...p,
                                      dependOnParticipant: nextDepend,
                                      quantity: nextDepend ? 300 : p.quantity || 1,
                                    };
                                  });
                                }}
                                className={cn(
                                  'w-5 h-5 rounded flex items-center justify-center transition-all cursor-pointer',
                                  newLineItem.dependOnParticipant
                                    ? 'bg-[#0B6B38] text-white shadow-xs'
                                    : 'border-2 border-[#CBD5E0] bg-white hover:border-[#718096]'
                                )}
                              >
                                {newLineItem.dependOnParticipant && <Check size={13} strokeWidth={3} />}
                              </button>
                              <span className="text-[9px] text-center text-[#718096] leading-tight select-none">
                                {newLineItem.dependOnParticipant ? 'Locked to attendees' : 'No'}
                              </span>
                            </div>
                          )}

                          {/* QTY (Locked when dependOnParticipant is checked) */}
                          <div className="pt-1">
                            <input
                              type="number"
                              min={1}
                              disabled={showParticipantDepend && newLineItem.dependOnParticipant}
                              value={newLineItem.quantity}
                              onChange={(e) =>
                                setNewLineItem((p) => ({
                                  ...p,
                                  quantity: Math.max(1, Number(e.target.value)),
                                }))
                              }
                              className={cn(
                                'w-full rounded border px-1.5 py-1.5 text-center text-[12px] font-bold focus:outline-none transition-colors',
                                showParticipantDepend && newLineItem.dependOnParticipant
                                  ? 'bg-[#E2E8F0] border-[#CBD5E0] text-[#718096] cursor-not-allowed select-none'
                                  : 'bg-white border-[#CBD5E0] text-[#181c1e] focus:border-[#103633]'
                              )}
                              title={
                                showParticipantDepend && newLineItem.dependOnParticipant
                                  ? 'Locked because it depends on number of attendees'
                                  : 'Quantity'
                              }
                            />
                            {showParticipantDepend && newLineItem.dependOnParticipant && (
                              <span className="block text-[9px] text-[#0B6B38] text-center mt-0.5 font-bold">
                                (Locked)
                              </span>
                            )}
                          </div>

                          {/* UNIT PRICE */}
                          <div className="pt-1">
                            <input
                              type="number"
                              min={0}
                              step={50000}
                              value={newLineItem.unitPrice}
                              onChange={(e) =>
                                setNewLineItem((p) => ({
                                  ...p,
                                  unitPrice: Math.max(0, Number(e.target.value)),
                                }))
                              }
                              className="w-full bg-white rounded border border-[#CBD5E0] px-1.5 py-1.5 text-right text-[12px] text-[#181c1e] focus:outline-none focus:border-[#103633]"
                            />
                          </div>

                          {/* TOTAL & ACTIONS (Save & Cancel) */}
                          <div className="flex flex-col items-end pt-1 gap-1.5">
                            <div className="font-extrabold text-[12px] text-[#103633] text-right">
                              {((Number(newLineItem.quantity) || 1) * (Number(newLineItem.unitPrice) || 0)).toLocaleString('vi-VN')}
                            </div>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setActiveBreakdownIdForLineItem(null)}
                                className="p-1 rounded text-[#718096] hover:text-[#181c1e] hover:bg-white text-[11px] font-medium"
                                title="Cancel"
                              >
                                <X size={14} />
                              </button>
                              <button
                                type="button"
                                onClick={handleSaveLineItem}
                                disabled={!newLineItem.title.trim()}
                                className={cn(
                                  'flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold text-white rounded transition-colors shadow-2xs',
                                  newLineItem.title.trim()
                                    ? 'bg-[#103633] hover:bg-[#164844] cursor-pointer'
                                    : 'bg-[#A0AEC0] cursor-not-allowed'
                                )}
                              >
                                <Check size={12} strokeWidth={2.5} />
                                Save
                              </button>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Add line item button at bottom of each breakdown table */}
                      <div className="px-4 py-2.5 bg-white border-t border-[#EDF2F7]">
                        <button
                          type="button"
                          onClick={() => handleOpenAddLineItem(breakdown.id)}
                          className="flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium text-[#103633] hover:bg-[#EEF5F4] rounded-md transition-colors"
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
            onClick={onConfirm}
            className="flex items-center gap-2 px-6 py-2.5 text-[13px] font-bold text-white bg-[#103633] rounded-md hover:bg-[#164844] shadow-sm hover:shadow transition-all"
          >
            <Check size={15} />
            Confirm &amp; Return to Event Schedule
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
                  Breakdown Name <span className="text-red-500">*</span>
                </label>
                <input
                  autoFocus
                  type="text"
                  placeholder="e.g. MARKETING & PROMOTION, TRANSPORTATION, SECURITY…"
                  value={newBreakdownName}
                  onChange={(e) => setNewBreakdownName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleCreateBreakdown();
                  }}
                  className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-[13px] text-[#181c1e] focus:outline-none focus:ring-2 focus:ring-[#103633]/20 focus:border-[#103633]"
                />
                <p className="text-[11px] text-[#718096] mt-1.5">
                  Create breakdown categories first, then add individual line items within each category.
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
                disabled={!newBreakdownName.trim()}
                className={cn(
                  'px-5 py-2 text-[12px] font-bold text-white rounded-md shadow-xs transition-colors',
                  newBreakdownName.trim()
                    ? 'bg-[#103633] hover:bg-[#164844]'
                    : 'bg-[#A0AEC0] cursor-not-allowed'
                )}
              >
                Create Breakdown
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal: Rename Breakdown ── */}
      {renamingBreakdown && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="w-full max-w-md bg-white rounded-xl shadow-2xl border border-[#EDF2F7] overflow-hidden animate-in zoom-in-95 duration-150">
            <div className="px-6 py-4 border-b border-[#EDF2F7] flex items-center justify-between bg-[#FAFCFC]">
              <div className="flex items-center gap-2">
                <Pencil size={16} className="text-[#103633]" />
                <h3 className="text-[15px] font-bold text-[#181c1e]">
                  Rename Breakdown
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setRenamingBreakdown(null)}
                className="p-1 text-[#718096] hover:text-[#181c1e] rounded"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-6 flex flex-col gap-3">
              <label className="text-[12px] font-semibold text-[#4A5568]">
                Breakdown Name <span className="text-red-500">*</span>
              </label>
              <input
                autoFocus
                type="text"
                value={renamingBreakdown.name}
                onChange={(e) =>
                  setRenamingBreakdown({ ...renamingBreakdown, name: e.target.value })
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSaveRenameBreakdown();
                  if (e.key === 'Escape') setRenamingBreakdown(null);
                }}
                className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-[13px] text-[#181c1e] focus:outline-none focus:border-[#103633] focus:ring-1 focus:ring-[#103633]"
              />
              <p className="text-[11px] text-[#718096]">
                This category will be renamed across the budget breakdown view.
              </p>
            </div>

            <div className="px-6 py-3.5 border-t border-[#EDF2F7] bg-[#FAFCFC] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenamingBreakdown(null)}
                className="px-4 py-2 text-[12px] font-medium text-[#718096] border border-[#E2E8F0] rounded-md hover:bg-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveRenameBreakdown}
                disabled={!renamingBreakdown.name.trim()}
                className={cn(
                  'px-5 py-2 text-[12px] font-bold text-white rounded-md shadow-xs transition-colors',
                  renamingBreakdown.name.trim()
                    ? 'bg-[#103633] hover:bg-[#164844]'
                    : 'bg-[#A0AEC0] cursor-not-allowed'
                )}
              >
                Save Changes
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
