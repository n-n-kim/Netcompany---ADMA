import { useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Check, ChevronDown, Plus, Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useRole } from '@/features/auth';
import { getApiErrorMessage } from '@/utils/api-error';
import type { Vendor } from '@/types/planning';
import { planningApi } from '../api/planningApi';
import { usePlanningMutation, useVendors } from '../api/usePlanning';

const inputCls =
  'w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-[13px] focus:outline-none focus:border-[#103633] focus:ring-1 focus:ring-[#103633]';

/** Small dialog to add a vendor to the shared list without leaving the form. */
export function NewVendorDialog({ initialName = '', onClose, onCreated }: { initialName?: string; onClose: () => void; onCreated: (v: Vendor) => void }) {
  const [form, setForm] = useState({ name: initialName, contactName: '', phone: '', email: '' });
  const create = usePlanningMutation(() =>
    planningApi.createVendor({
      name: form.name.trim(),
      contactName: form.contactName.trim() || null,
      phone: form.phone.trim() || null,
      email: form.email.trim() || null,
    }),
  );
  const submit = async () => {
    if (!form.name.trim()) return;
    try {
      const v = await create.mutateAsync(undefined);
      toast.success(`Vendor "${v.name}" added.`);
      onCreated(v);
    } catch (e) {
      toast.error(getApiErrorMessage(e, 'Could not add the vendor.'));
    }
  };
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 backdrop-blur-[2px] p-4" onClick={onClose}>
      <div className="w-full max-w-md bg-white rounded-xl shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <div className="px-5 py-3.5 flex items-center justify-between bg-[#FAFCFC] border-b border-[#EDF2F7]">
          <h3 className="text-[15px] font-bold text-[#181c1e]">New vendor</h3>
          <button type="button" onClick={onClose} className="p-1 rounded text-[#718096] hover:text-[#181c1e]">
            <X size={16} />
          </button>
        </div>
        <div className="p-5 flex flex-col gap-3">
          <p className="text-[12px] text-[#718096]">Vendors are shared by every club: check the list first so the same supplier is not added twice.</p>
          <label className="flex flex-col gap-1 text-[11px] font-semibold uppercase tracking-wider text-[#718096]">
            Name *
            <input autoFocus value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} onKeyDown={(e) => e.key === 'Enter' && submit()} className={inputCls} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1 text-[11px] font-semibold uppercase tracking-wider text-[#718096]">
              Contact person
              <input value={form.contactName} onChange={(e) => setForm((f) => ({ ...f, contactName: e.target.value }))} className={inputCls} />
            </label>
            <label className="flex flex-col gap-1 text-[11px] font-semibold uppercase tracking-wider text-[#718096]">
              Phone
              <input value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} className={inputCls} />
            </label>
          </div>
          <label className="flex flex-col gap-1 text-[11px] font-semibold uppercase tracking-wider text-[#718096]">
            Email
            <input type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} className={inputCls} />
          </label>
        </div>
        <div className="px-5 py-3 border-t border-[#EDF2F7] bg-[#FAFCFC] flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 text-[12px] font-medium text-[#718096] border border-[#E2E8F0] rounded-md hover:bg-white">
            Cancel
          </button>
          <button
            type="button"
            disabled={!form.name.trim() || create.isPending}
            onClick={submit}
            className="flex items-center gap-1.5 px-4 py-2 text-[12px] font-bold text-white bg-[#103633] rounded-md hover:bg-[#164844] disabled:bg-[#A0AEC0]"
          >
            <Check size={13} /> {create.isPending ? 'Adding…' : 'Add vendor'}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Vendor picker over the vendors the user can see (own club + shared): a search box on top, the
 * matching vendors, and "+ Add new vendor" as the last entry (prefilled with what was typed).
 */
export function VendorSelect({
  value,
  onChange,
  className,
  allowedIds,
  excludeIds,
  addedIds,
  allowCreate = true,
  allowNone = true,
  placeholder = 'Select vendor…',
  emptyHint,
}: {
  value: string;
  onChange: (vendorId: string, vendor?: Vendor) => void;
  className?: string;
  /** Only these vendors can be picked (e.g. the vendors chosen for the event). */
  allowedIds?: string[];
  /** Hidden from the list. */
  excludeIds?: string[];
  /** Listed but not pickable, tagged "Added" (e.g. vendors already on the event). */
  addedIds?: string[];
  allowCreate?: boolean;
  /** Show the "No vendor" entry. */
  allowNone?: boolean;
  placeholder?: string;
  /** Shown when the list has no vendor to pick. */
  emptyHint?: string;
}) {
  const { data: allVendors = [] } = useVendors();
  const { isClubOwner, isReviewer } = useRole();
  const canCreate = allowCreate && (isClubOwner || isReviewer);
  const vendors = useMemo(
    () => allVendors.filter((v) => (!allowedIds || allowedIds.includes(v.id)) && !excludeIds?.includes(v.id)),
    [allVendors, allowedIds, excludeIds],
  );
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const [creating, setCreating] = useState<string | null>(null);
  // The picker can sit inside a horizontally scrolling table: the list is positioned on the screen.
  // Opening upwards anchors the list's bottom edge to the field, so a short list stays next to it.
  const [pos, setPos] = useState<{ top?: number; bottom?: number; left: number; width: number; maxHeight: number }>({ top: 0, left: 0, width: 240, maxHeight: 340 });
  const buttonRef = useRef<HTMLButtonElement>(null);

  const selected = allVendors.find((v) => v.id === value);
  const term = q.trim().toLowerCase();
  const matches = useMemo(
    () => vendors.filter((v) => !term || [v.name, v.contactName, v.phone].some((x) => x?.toLowerCase().includes(term))),
    [vendors, term],
  );
  const exact = vendors.some((v) => v.name.trim().toLowerCase() === term);
  // entries: "no vendor" (when not searching), the matches, then "+ add"
  const entries: Array<{ kind: 'none' } | { kind: 'vendor'; vendor: Vendor } | { kind: 'add' }> = [
    ...(term || !allowNone ? [] : [{ kind: 'none' as const }]),
    ...matches.map((vendor) => ({ kind: 'vendor' as const, vendor })),
    ...(canCreate ? [{ kind: 'add' as const }] : []),
  ];

  const openList = () => {
    const r = buttonRef.current?.getBoundingClientRect();
    if (r) {
      // Always under the field; the list gets shorter when the screen bottom is close.
      // It only opens above when there is almost no room below.
      const spaceBelow = window.innerHeight - r.bottom - 12;
      const spaceAbove = r.top - 12;
      const openUp = spaceBelow < 180 && spaceAbove > spaceBelow;
      const maxHeight = Math.min(340, openUp ? spaceAbove : spaceBelow);
      setPos({
        ...(openUp ? { bottom: window.innerHeight - r.top + 4 } : { top: r.bottom + 4 }),
        left: Math.min(r.left, window.innerWidth - Math.max(r.width, 260) - 8),
        width: Math.max(r.width, 260),
        maxHeight,
      });
    }
    setQ('');
    setActive(0);
    setOpen(true);
  };
  const pick = (i: number) => {
    const e = entries[i];
    if (!e) return;
    if (e.kind === 'none') onChange('');
    if (e.kind === 'vendor') {
      if (addedIds?.includes(e.vendor.id)) return;
      onChange(e.vendor.id, e.vendor);
    }
    if (e.kind === 'add') {
      setCreating(q.trim());
      setOpen(false);
      return;
    }
    setOpen(false);
  };

  return (
    <div className={cn('relative min-w-0', className)}>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => (open ? setOpen(false) : openList())}
        className="w-full h-8 flex items-center justify-between gap-2 bg-white rounded border border-[#CBD5E0] px-2.5 text-left text-[12px] text-[#181c1e] hover:border-[#103633] focus:outline-none focus:border-[#103633] focus:ring-1 focus:ring-[#103633]"
      >
        <span className={cn('truncate', !selected && 'text-[#A0AEC0]')}>{selected?.name ?? placeholder}</span>
        <ChevronDown size={13} className="shrink-0 text-[#718096]" />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div style={{ top: pos.top, bottom: pos.bottom, left: pos.left, width: pos.width, maxHeight: pos.maxHeight }} className="fixed z-50 flex flex-col rounded-md border border-[#E2E8F0] bg-white shadow-xl overflow-hidden">
            <div className="relative border-b border-[#EDF2F7] p-2">
              <Search size={13} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#A0AEC0]" />
              <input
                autoFocus
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setActive(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setActive((a) => Math.min(entries.length - 1, a + 1));
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setActive((a) => Math.max(0, a - 1));
                  } else if (e.key === 'Enter') {
                    e.preventDefault();
                    pick(active);
                  } else if (e.key === 'Escape') setOpen(false);
                }}
                placeholder="Search vendor…"
                className="w-full h-8 rounded border border-[#E2E8F0] bg-[#F7FAFA] pl-7 pr-2 text-[12px] focus:bg-white focus:outline-none focus:border-[#103633]"
              />
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto py-1">
              {entries.map((e, i) => {
                if (e.kind === 'add') {
                  return (
                    <button
                      key="add"
                      type="button"
                      onMouseEnter={() => setActive(i)}
                      onClick={() => pick(i)}
                      className={cn(
                        'mt-1 w-full flex items-center gap-2 border-t border-[#EDF2F7] px-3 py-2 text-left text-[12px] font-semibold text-[#103633]',
                        active === i && 'bg-[#EEF5F4]',
                      )}
                    >
                      <Plus size={13} />
                      {term && !exact ? `Add “${q.trim()}” as a new vendor` : 'Add new vendor'}
                    </button>
                  );
                }
                const isSel = e.kind === 'none' ? !value : e.vendor.id === value;
                const added = e.kind === 'vendor' && Boolean(addedIds?.includes(e.vendor.id));
                return (
                  <button
                    key={e.kind === 'none' ? 'none' : e.vendor.id}
                    type="button"
                    disabled={added}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => pick(i)}
                    className={cn(
                      'w-full flex items-center justify-between gap-2 px-3 py-1.5 text-left text-[12px]',
                      active === i && !added && 'bg-[#F1F5F5]',
                      added && 'opacity-60 cursor-default',
                    )}
                  >
                    <span className="min-w-0">
                      <span className={cn('block truncate', e.kind === 'none' ? 'text-[#718096] italic' : 'font-medium text-[#181c1e]')}>
                        {e.kind === 'none' ? 'No vendor' : e.vendor.name}
                      </span>
                      {e.kind === 'vendor' && (e.vendor.contactName || e.vendor.phone) && (
                        <span className="block truncate text-[10px] text-[#A0AEC0]">{[e.vendor.contactName, e.vendor.phone].filter(Boolean).join(' · ')}</span>
                      )}
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      {e.kind === 'vendor' && !e.vendor.clubId && (
                        <span className="rounded bg-[#EDF2F7] px-1.5 py-px text-[9px] font-bold uppercase text-[#718096]">Shared</span>
                      )}
                      {added && <span className="rounded bg-[#F0FFF4] px-1.5 py-px text-[9px] font-bold uppercase text-[#276749]">Added</span>}
                      {isSel && <Check size={13} className="text-[#103633]" />}
                    </span>
                  </button>
                );
              })}
              {term && matches.length === 0 && <p className="px-3 py-2 text-[12px] text-[#A0AEC0]">No vendor matches “{q.trim()}”.</p>}
              {!term && vendors.length === 0 && emptyHint && <p className="px-3 py-2 text-[12px] text-[#A0AEC0]">{emptyHint}</p>}
            </div>
          </div>
        </>
      )}

      {creating !== null && (
        <NewVendorDialog
          initialName={creating}
          onClose={() => setCreating(null)}
          onCreated={(v) => {
            setCreating(null);
            onChange(v.id, v);
          }}
        />
      )}
    </div>
  );
}
