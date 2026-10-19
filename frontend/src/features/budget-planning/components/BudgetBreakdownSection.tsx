import { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  FolderOpen,
  Cpu,
  Wrench,
  Shirt,
  Megaphone,
  Plus,
  MoreVertical,
  Pencil,
  Trash2,
  Check,
  X,
  Store,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { BudgetBreakdown, BreakdownLineItem } from '../types';
import { VndAmount } from './VndAmount';

// ─── Icon mapping ─────────────────────────────────────────────────────────────

const ICON_MAP = {
  folder:    <FolderOpen size={15} className="text-[#103633]" />,
  equipment: <Cpu size={15} className="text-[#2B6CB0]" />,
  service:   <Wrench size={15} className="text-[#744210]" />,
  apparel:   <Shirt size={15} className="text-[#553C9A]" />,
  marketing: <Megaphone size={15} className="text-[#C05621]" />,
};

// ─── Vendor chip ──────────────────────────────────────────────────────────────

function VendorChip({ name }: { name: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#EDF2F7] text-[11px] font-medium text-[#4A5568] leading-none whitespace-nowrap shadow-2xs">
      <Store size={12} className="text-[#718096] shrink-0" />
      <span className="truncate max-w-[140px]">{name}</span>
    </span>
  );
}

// ─── BudgetBreakdownSection ───────────────────────────────────────────────────

interface Props {
  breakdown: BudgetBreakdown;
  defaultOpen?: boolean;
  /** When false (Annual Purchases), hide the 'Depend on Participant' column and inputs */
  showParticipantDepend?: boolean;
  onUpdateBreakdown?: (updated: BudgetBreakdown) => void;
  onDeleteBreakdown?: (breakdownId: string) => void;
  availableVendors?: string[];
}

export function BudgetBreakdownSection({
  breakdown,
  defaultOpen = true,
  showParticipantDepend = false,
  onUpdateBreakdown,
  onDeleteBreakdown,
  availableVendors = [
    'District Sports Complex',
    'SoundWave AV Pro',
    'Ky Nguyen Studio',
    'The Grand Palace Dining',
    'Pioneer Pro Audio VN',
    'HazeFX Global',
    'VietPro Uniforms',
  ],
}: Props) {
  const [open, setOpen] = useState(defaultOpen);
  const [menuOpen, setMenuOpen] = useState(false);

  // ── Inline Line Item Input State ──
  const [isAddingItem, setIsAddingItem] = useState(false);
  const [newLineItem, setNewLineItem] = useState({
    title: '',
    titleVi: '',
    description: '',
    vendor: availableVendors[0] || 'Direct Booking',
    customVendor: '',
    dependOnParticipant: false,
    quantity: 1,
    unitPrice: 1000000,
  });

  // ── Modals State ──
  const [showRenameModal, setShowRenameModal] = useState(false);
  const [renameValue, setRenameValue] = useState(breakdown.name);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  const subtotal = breakdown.lineItems.reduce((s, li) => s + li.total, 0);
  const icon = ICON_MAP[breakdown.icon ?? 'folder'] ?? ICON_MAP.folder;

  // ── Handlers ──
  const handleOpenAddLineItem = () => {
    setOpen(true);
    setIsAddingItem(true);
    setMenuOpen(false);
    setNewLineItem({
      title: '',
      titleVi: '',
      description: '',
      vendor: availableVendors[0] || 'Direct Booking',
      customVendor: '',
      dependOnParticipant: false,
      quantity: 1,
      unitPrice: 1000000,
    });
  };

  const handleSaveLineItem = () => {
    if (!newLineItem.title.trim()) return;

    const vendorToUse = newLineItem.customVendor.trim()
      ? newLineItem.customVendor.trim()
      : newLineItem.vendor === 'custom'
      ? 'Custom Vendor'
      : newLineItem.vendor;

    const qty = Math.max(1, Number(newLineItem.quantity) || 1);
    const price = Math.max(0, Number(newLineItem.unitPrice) || 0);
    const nextLineNo = (breakdown.lineItems.length > 0
      ? Math.max(...breakdown.lineItems.map((li) => li.lineNo || 0))
      : 0) + 1;

    const newItem: BreakdownLineItem = {
      id: `li-${Date.now()}`,
      lineNo: nextLineNo,
      title: newLineItem.title.trim(),
      titleVi: newLineItem.titleVi.trim() || undefined,
      description: newLineItem.description.trim() || 'Equipment & operational services',
      vendors: [vendorToUse || 'Direct Booking'],
      dependOnParticipant: showParticipantDepend ? newLineItem.dependOnParticipant : false,
      quantity: qty,
      unitPrice: price,
      total: qty * price,
    };

    const updated: BudgetBreakdown = {
      ...breakdown,
      lineItems: [...breakdown.lineItems, newItem],
    };

    onUpdateBreakdown?.(updated);
    setIsAddingItem(false);
  };

  const handleDeleteLineItem = (itemId: string) => {
    const updated: BudgetBreakdown = {
      ...breakdown,
      lineItems: breakdown.lineItems.filter((li) => li.id !== itemId),
    };
    onUpdateBreakdown?.(updated);
  };

  const handleToggleParticipant = (itemId: string) => {
    if (!showParticipantDepend) return;
    const updated: BudgetBreakdown = {
      ...breakdown,
      lineItems: breakdown.lineItems.map((li) =>
        li.id === itemId ? { ...li, dependOnParticipant: !li.dependOnParticipant } : li
      ),
    };
    onUpdateBreakdown?.(updated);
  };

  const handleConfirmRename = () => {
    if (!renameValue.trim()) return;
    const updated: BudgetBreakdown = {
      ...breakdown,
      name: renameValue.trim().toUpperCase(),
    };
    onUpdateBreakdown?.(updated);
    setShowRenameModal(false);
  };

  const handleConfirmDelete = () => {
    onDeleteBreakdown?.(breakdown.id);
    setShowDeleteModal(false);
  };

  return (
    <div className="border border-[#E2E8F0] rounded-lg overflow-hidden bg-white shadow-2xs">

      {/* ── Section header ── */}
      <div
        className={cn(
          'flex items-center justify-between px-4 py-3 cursor-pointer select-none bg-[#FAFCFC]',
          'hover:bg-[#F2F7F6] transition-colors',
          open && 'border-b border-[#EDF2F7]',
        )}
        onClick={() => setOpen((v) => !v)}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            className="text-[#718096] hover:text-[#181c1e] transition-colors"
          >
            {open ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
          </button>

          {/* Icon + name */}
          <span className="flex items-center gap-2 truncate">
            {icon}
            <span className="text-[13px] font-bold tracking-wider uppercase text-text-primary truncate">
              {breakdown.name}
            </span>
            <span className="text-[11px] text-text-muted font-medium whitespace-nowrap">
              ({breakdown.lineItems.length} ITEMS)
            </span>
          </span>
        </div>

        {/* Right side: Subtotal & Menu */}
        <div className="flex items-center gap-4 shrink-0">
          <div className="text-[12px] font-medium text-[#718096]">
            SUBTOTAL:{' '}
            <span className="font-extrabold text-[#181c1e] text-[13px]">
              <VndAmount amount={subtotal} size="sm" className="text-[#103633] font-bold" />
            </span>{' '}
            VND
          </div>

          {/* Menu button */}
          <div className="relative">
            <button
              type="button"
              className="p-1.5 rounded hover:bg-[#E2E8F0] transition-colors text-text-muted hover:text-[#181c1e]"
              onClick={(e) => {
                e.stopPropagation();
                setMenuOpen((v) => !v);
              }}
              title="More options"
            >
              <MoreVertical size={16} />
            </button>

            {menuOpen && (
              <>
                <div
                  className="fixed inset-0 z-20"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMenuOpen(false);
                  }}
                />
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute right-0 top-7 w-48 bg-white rounded-md shadow-xl border border-[#EDF2F7] py-1 z-30 animate-in fade-in zoom-in-95 duration-100"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setRenameValue(breakdown.name);
                      setShowRenameModal(true);
                      setMenuOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 text-[12px] font-medium text-[#181c1e] hover:bg-[#F7FAFA] flex items-center gap-2.5 transition-colors"
                  >
                    <Pencil size={13} className="text-[#4A5568]" />
                    Rename breakdown
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenAddLineItem}
                    className="w-full text-left px-3 py-2 text-[12px] font-medium text-[#181c1e] hover:bg-[#F7FAFA] flex items-center gap-2.5 transition-colors"
                  >
                    <Plus size={13} className="text-[#4A5568]" />
                    Add line item
                  </button>
                  <div className="my-1 border-t border-[#EDF2F7]" />
                  <button
                    type="button"
                    onClick={() => {
                      setShowDeleteModal(true);
                      setMenuOpen(false);
                    }}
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

      {/* ── Line items table ── */}
      {open && (
        <div>
          {/* Column header */}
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

          {/* Line item rows */}
          {breakdown.lineItems.length > 0 ? (
            <div className="divide-y divide-[#F1F5F5]">
              {breakdown.lineItems.map((li, idx) => (
                <div
                  key={li.id}
                  className={cn(
                    'grid gap-2 px-4 py-3 bg-white hover:bg-[#F9FCFC] items-center text-[12px] text-[#181c1e] transition-colors group',
                    showParticipantDepend
                      ? 'grid-cols-[40px_2.2fr_2fr_1.6fr_140px_60px_120px_120px]'
                      : 'grid-cols-[40px_2.4fr_2fr_1.6fr_70px_120px_120px]'
                  )}
                >
                  {/* Line number */}
                  <div className="font-mono text-[11px] text-[#718096]">
                    {String(li.lineNo || idx + 1).padStart(2, '0')}
                  </div>

                  {/* Title */}
                  <div className="pr-2">
                    <p className="text-[13px] font-bold text-[#181c1e] leading-snug">{li.title}</p>
                    {li.titleVi && (
                      <p className="text-[11px] text-[#718096] leading-tight mt-0.5">{li.titleVi}</p>
                    )}
                  </div>

                  {/* Description */}
                  <div className="text-[#4A5568] text-[12px] leading-relaxed pr-2">
                    {li.description || '—'}
                  </div>

                  {/* Vendor chips */}
                  <div className="flex flex-wrap gap-1 items-center">
                    {(li.vendors ?? []).length > 0 ? (
                      li.vendors!.map((v) => <VendorChip key={v} name={v} />)
                    ) : (
                      <span className="text-[#A0AEC0] text-[11px]">—</span>
                    )}
                  </div>

                  {/* Depend on participant (Only shown when showParticipantDepend is true) */}
                  {showParticipantDepend && (
                    <div className="flex justify-center">
                      <button
                        type="button"
                        onClick={() => handleToggleParticipant(li.id)}
                        className={cn(
                          'w-4 h-4 rounded flex items-center justify-center transition-all',
                          li.dependOnParticipant
                            ? 'bg-[#0B6B38] text-white shadow-2xs'
                            : 'border border-[#CBD5E0] bg-white hover:border-[#718096]'
                        )}
                      >
                        {li.dependOnParticipant && <Check size={11} strokeWidth={3} />}
                      </button>
                    </div>
                  )}

                  {/* Qty */}
                  <div className="text-center font-bold text-[13px] text-[#181c1e] font-mono">
                    {li.quantity.toLocaleString('vi-VN')}
                  </div>

                  {/* Unit price */}
                  <div className="text-right font-medium text-[13px] text-[#181c1e]">
                    {li.unitPrice.toLocaleString('vi-VN')}
                  </div>

                  {/* Total + Delete */}
                  <div className="text-right font-bold text-[13px] text-[#181c1e] flex items-center justify-end gap-1.5">
                    <span>{li.total.toLocaleString('vi-VN')}</span>
                    <button
                      type="button"
                      onClick={() => handleDeleteLineItem(li.id)}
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

          {/* ── Inline Simulated Input Row ── */}
          {isAddingItem && (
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

              {/* Title */}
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

              {/* Description */}
              <div className="pr-1 pt-0.5">
                <textarea
                  rows={2}
                  placeholder="Description / operational notes…"
                  value={newLineItem.description}
                  onChange={(e) => setNewLineItem((p) => ({ ...p, description: e.target.value }))}
                  className="w-full bg-white rounded border border-[#CBD5E0] px-2 py-1.5 text-[11px] text-[#4A5568] focus:outline-none focus:border-[#103633] resize-none"
                />
              </div>

              {/* Vendor */}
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

              {/* Depend on Participant (Only rendered if showParticipantDepend is true) */}
              {showParticipantDepend && (
                <div className="flex flex-col items-center justify-center pt-1.5 gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setNewLineItem((p) => {
                        const next = !p.dependOnParticipant;
                        return { ...p, dependOnParticipant: next };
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
                    {newLineItem.dependOnParticipant ? 'Locked to attendee' : 'No'}
                  </span>
                </div>
              )}

              {/* Qty */}
              <div className="pt-1">
                <input
                  type="number"
                  min={1}
                  value={newLineItem.quantity}
                  onChange={(e) =>
                    setNewLineItem((p) => ({
                      ...p,
                      quantity: Math.max(1, Number(e.target.value)),
                    }))
                  }
                  className="w-full rounded border bg-white border-[#CBD5E0] text-[#181c1e] px-1.5 py-1.5 text-center text-[12px] font-bold focus:outline-none focus:border-[#103633] transition-colors"
                  placeholder="Qty"
                />
              </div>

              {/* Unit Price */}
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
                  placeholder="Unit price"
                />
              </div>

              {/* Total & Save/Cancel Actions */}
              <div className="flex flex-col items-end pt-1 gap-1.5">
                <div className="font-extrabold text-[12px] text-[#103633] text-right">
                  {((Number(newLineItem.quantity) || 1) * (Number(newLineItem.unitPrice) || 0)).toLocaleString('vi-VN')}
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

          {/* ── Add line item button ── */}
          {!isAddingItem && (
            <div className="px-4 py-2.5 bg-white border-t border-[#F0F4F4]">
              <button
                type="button"
                onClick={handleOpenAddLineItem}
                className="flex items-center gap-1.5 text-[12px] font-semibold text-[#103633] hover:text-[#164844] transition-colors group"
              >
                <span className="w-5 h-5 rounded flex items-center justify-center border border-[#103633] group-hover:bg-[#103633] group-hover:text-white transition-colors">
                  <Plus size={11} />
                </span>
                Add line item
              </button>
            </div>
          )}
        </div>
      )}

      {/* ── Rename Modal ── */}
      {showRenameModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-lg shadow-xl border border-[#EDF2F7] w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EDF2F7] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Pencil size={15} className="text-[#103633]" />
                <h3 className="text-[14px] font-bold text-[#181c1e] uppercase tracking-wide">
                  Rename Breakdown
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowRenameModal(false)}
                className="text-[#718096] hover:text-[#181c1e] p-1 rounded"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-5">
              <label className="block text-[11px] font-bold text-[#4A5568] uppercase tracking-wider mb-1.5">
                Breakdown Name
              </label>
              <input
                autoFocus
                type="text"
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleConfirmRename()}
                className="w-full bg-[#F7FAFA] border border-[#CBD5E0] rounded-md px-3 py-2 text-[13px] font-semibold text-[#181c1e] focus:outline-none focus:border-[#103633] focus:bg-white"
                placeholder="e.g. ANNUAL HARDWARE & SOUND"
              />
            </div>
            <div className="px-5 py-3 bg-[#F7FAFA] border-t border-[#EDF2F7] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowRenameModal(false)}
                className="px-3.5 py-1.5 text-[12px] font-semibold text-[#4A5568] hover:bg-[#E2E8F0] rounded transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmRename}
                disabled={!renameValue.trim()}
                className="px-4 py-1.5 text-[12px] font-bold text-white bg-[#103633] hover:bg-[#164844] rounded transition-colors disabled:opacity-50"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Delete Modal ── */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-lg shadow-xl border border-[#EDF2F7] w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EDF2F7] flex items-center justify-between">
              <div className="flex items-center gap-2 text-red-600">
                <Trash2 size={16} />
                <h3 className="text-[14px] font-bold uppercase tracking-wide">
                  Delete Breakdown
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowDeleteModal(false)}
                className="text-[#718096] hover:text-[#181c1e] p-1 rounded"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-5 text-[13px] text-[#4A5568] leading-relaxed">
              Are you sure you want to delete breakdown <strong className="text-[#181c1e]">{breakdown.name}</strong> with{' '}
              <strong className="text-[#181c1e]">{breakdown.lineItems.length} line item(s)</strong>?
              This action will permanently remove all expense items under this category.
            </div>
            <div className="px-5 py-3 bg-[#F7FAFA] border-t border-[#EDF2F7] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowDeleteModal(false)}
                className="px-3.5 py-1.5 text-[12px] font-semibold text-[#4A5568] hover:bg-[#E2E8F0] rounded transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-1.5 text-[12px] font-bold text-white bg-red-600 hover:bg-red-700 rounded transition-colors"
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
