import { useState } from 'react';
import { toast } from 'sonner';
import { Check, Package, Pencil, Trash2, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatVnd } from '@/utils/format';
import { getApiErrorMessage } from '@/utils/api-error';
import { ChatButton, fieldLabel, ResolveToggle } from '@/features/budget-review';
import type { Item, QuantityMode, ReviewItem, Vendor } from '@/types/planning';
import { planningApi } from '../api/planningApi';
import { usePlanningMutation } from '../api/usePlanning';
import { VendorSelect } from './VendorSelect';

/** An item as shown in the workbench (snapshot or live). */
export type WorkbenchItem = Item & { sessionCount: number; lineTotal?: number };

/** Which column a requested item field is shown in. */
const ITEM_COLUMN: Record<string, string> = {
  name: 'title',
  categoryId: 'title',
  description: 'description',
  vendorId: 'vendor',
  quantity: 'qty',
  selections: 'sessions',
  unitPrice: 'unitPrice',
};
/** Laid out to fit half the page (original and current side by side). */
const GRID = 'grid-cols-[20px_minmax(90px,1.5fr)_minmax(70px,1fr)_66px_50px_70px_78px_48px]';
const FIELD = 'w-full h-8 bg-white rounded border border-[#CBD5E0] px-2 text-[12px] focus:outline-none focus:border-[#103633] focus:ring-1 focus:ring-[#103633]';

/** A table cell; highlighted when the Chairman asked to change it, with the reason and the chat on hover. */
export function ReqCell({
  reqs,
  itemName,
  chatCount,
  onChat,
  className,
  alignRight,
  canResolve,
  children,
}: {
  canResolve?: boolean;
  reqs: ReviewItem[];
  itemName: string;
  chatCount?: (id: string) => number;
  onChat?: (r: ReviewItem, itemName: string) => void;
  className?: string;
  alignRight?: boolean;
  children: React.ReactNode;
}) {
  if (!reqs.length) return <div className={className}>{children}</div>;
  // Yellow = still to fix; green = every request on the cell marked as resolved by the club.
  const resolved = reqs.every((r) => r.clubResolvedAt);
  return (
    <div
      className={cn(
        'group/cell relative -mx-1.5 rounded px-1.5 py-1 cursor-help',
        resolved ? 'bg-[#DCFCE7] ring-1 ring-[#68D391]' : 'bg-[#FEF3C7] ring-1 ring-[#F6AD55]',
        className,
      )}
    >
      {children}
      <div className={cn('invisible group-hover/cell:visible absolute top-full z-30 pt-1 w-72', alignRight ? 'right-0' : 'left-0')}>
        <div className="rounded-md border border-[#FBD38D] bg-white p-3 shadow-xl text-left">
          {reqs.map((r) => (
            <div key={r.id} className="flex items-start justify-between gap-2 [&+&]:mt-2 [&+&]:border-t [&+&]:border-[#FEEBC8] [&+&]:pt-2">
              <div className="min-w-0 text-[12px] font-normal text-[#744210]">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#B7791F]">Reason · {fieldLabel(r.fieldName)}</p>
                <p className="mt-0.5 whitespace-pre-wrap">{r.comment}</p>
              </div>
              <span className="flex shrink-0 flex-col items-end gap-1">
                {onChat && <ChatButton count={chatCount?.(r.id) ?? 0} onClick={() => onChat(r, itemName)} />}
                {canResolve && <ResolveToggle item={r} />}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

interface Draft {
  name: string;
  description: string;
  vendorId: string;
  quantityMode: QuantityMode;
  quantity: number;
  unitPrice: number;
}

/**
 * The items of one event, category by category, in the same columns as the budget editor.
 * - original: the round as sent; requested fields highlighted (hover = reason + chat).
 * - current: the live plan; pencil edits a line in place and saves it at once, trash deletes it.
 */
export function WorkbenchItems({
  mode,
  items,
  categoryOrder,
  categories,
  vendors,
  participants,
  requests = [],
  chatCount,
  onChat,
  editable = false,
  canResolve = false,
}: {
  /** the club may mark requests as resolved (latest round only) */
  canResolve?: boolean;
  mode: 'original' | 'current';
  items: WorkbenchItem[];
  categoryOrder: string[];
  categories: Map<string, string>;
  vendors: Map<string, Vendor>;
  participants: number;
  requests?: ReviewItem[];
  chatCount?: (id: string) => number;
  onChat?: (r: ReviewItem, itemName: string) => void;
  editable?: boolean;
}) {
  const [editing, setEditing] = useState<{ id: string; draft: Draft } | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const update = usePlanningMutation(({ id, body }: { id: string; body: Partial<Draft> & { name: string } }) => planningApi.updateItem(id, body));
  const remove = usePlanningMutation((id: string) => planningApi.deleteItem(id));
  const showActions = mode === 'current';

  const groups = [...new Set([...categoryOrder, ...items.map((i) => i.categoryId)])]
    .map((id) => ({ id, name: categories.get(id) ?? 'Other', items: items.filter((i) => i.categoryId === id) }))
    .filter((g) => g.items.length > 0);
  const reqsOf = (itemId: string, column: string) =>
    requests.filter((r) => r.targetId === itemId && (r.fieldName === null ? column === 'title' : ITEM_COLUMN[r.fieldName] === column));

  const save = () => {
    if (!editing || !editing.draft.name.trim()) return;
    const d = editing.draft;
    update.mutate(
      {
        id: editing.id,
        body: {
          name: d.name.trim(),
          description: d.description.trim() || null,
          vendorId: d.vendorId || null,
          quantityMode: d.quantityMode,
          quantity: Math.max(0.01, Number(d.quantity) || 1),
          unitPrice: Math.max(0, Number(d.unitPrice) || 0),
        } as Partial<Draft> & { name: string },
      },
      {
        onSuccess: () => {
          toast.success('Item saved.');
          setEditing(null);
        },
        onError: (e) => toast.error(getApiErrorMessage(e, 'Could not save the item.')),
      },
    );
  };
  const confirmDelete = (id: string) =>
    remove.mutate(id, {
      onSuccess: () => {
        toast.success('Item deleted.');
        setDeleting(null);
      },
      onError: (e) => toast.error(getApiErrorMessage(e, 'Could not delete the item.')),
    });

  if (!groups.length) return <p className="py-8 text-center text-[13px] text-text-muted">No budget item.</p>;
  return (
    <div className="flex flex-col gap-4">
      {groups.map((g) => {
        const subtotal = g.items.reduce((sum, i) => sum + Number(i.lineTotal ?? 0), 0);
        return (
          <div key={g.id} className="bg-white rounded-lg border border-[#E2E8F0]">
            <div className="flex items-center justify-between px-4 py-3 bg-[#FAFCFC] border-b border-[#EDF2F7] rounded-t-lg">
              <span className="flex items-center gap-2">
                <Package size={15} className="text-[#103633]" />
                <span className="text-[13px] font-bold uppercase tracking-wide text-[#181c1e]">{g.name}</span>
                <span className="text-[11px] text-[#718096]">({g.items.length} items)</span>
              </span>
              <span className="text-[12px] text-[#718096]">
                <span className="font-bold text-[#181c1e]">{formatVnd(subtotal)}</span> VND
              </span>
            </div>
            <div className={cn('grid gap-1.5 px-3 py-2.5 border-b border-[#EDF2F7] text-[9px] font-bold uppercase tracking-wider text-[#718096]', GRID)}>
              <span>#</span>
              <span>Title / description</span>
              <span>Vendor</span>
              <span className="text-center">Qty</span>
              <span className="text-center">Sessions</span>
              <span className="text-right">Unit price</span>
              <span className="text-right">Total</span>
              <span />
            </div>
            {g.items.map((i, idx) => {
              const perPerson = i.quantityMode === 'PER_PARTICIPANT';
              const isEditing = editing?.id === i.id;
              if (isEditing) {
                const d = editing.draft;
                const set = (patch: Partial<Draft>) => setEditing({ id: i.id, draft: { ...d, ...patch } });
                return (
                  <div key={i.id} className={cn('grid gap-1.5 px-3 py-2.5 items-center bg-[#F0F7F6] border-y-2 border-[#103633]/30 text-[12px]', GRID)}>
                    <span className="font-mono text-[11px] text-[#103633] font-bold">{String(idx + 1).padStart(2, '0')}</span>
                    <span className="flex flex-col gap-1">
                      <input autoFocus value={d.name} onChange={(e) => set({ name: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && save()} className={cn(FIELD, 'font-semibold')} />
                      <input value={d.description} onChange={(e) => set({ description: e.target.value })} placeholder="Description" className={FIELD} />
                    </span>
                    <VendorSelect value={d.vendorId} onChange={(vendorId) => set({ vendorId })} />
                    <span className="flex flex-col gap-1">
                      <input type="number" min={0} step="any" value={d.quantity} onChange={(e) => set({ quantity: Number(e.target.value) })} className={cn(FIELD, 'text-center font-bold px-1')} />
                      <select value={d.quantityMode} onChange={(e) => set({ quantityMode: e.target.value as QuantityMode })} className={cn(FIELD, 'h-7 px-0.5 font-semibold text-[10px]')}>
                        <option value="FIXED">Fixed</option>
                        <option value="PER_PARTICIPANT">Per pax</option>
                      </select>
                    </span>
                    <span className="text-center font-mono text-[11px]">{i.sessionCount}</span>
                    <input type="number" min={0} step={1000} value={d.unitPrice} onChange={(e) => set({ unitPrice: Number(e.target.value) })} className={cn(FIELD, 'text-right')} />
                    <span className="text-right text-[10px] text-[#718096]">—</span>
                    <span className="flex items-center justify-end gap-1">
                      <button type="button" onClick={() => setEditing(null)} className="p-1.5 rounded text-[#718096] hover:bg-white" title="Cancel">
                        <X size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={save}
                        disabled={!d.name.trim() || update.isPending}
                        className="p-1.5 rounded bg-[#103633] text-white hover:bg-[#164844] disabled:bg-[#A0AEC0]"
                        title="Save"
                      >
                        <Check size={14} />
                      </button>
                    </span>
                  </div>
                );
              }
              const cell = (column: string, className: string, children: React.ReactNode) => (
                <ReqCell
                  reqs={reqsOf(i.id, column)}
                  itemName={i.name}
                  chatCount={chatCount}
                  onChat={onChat}
                  className={className}
                  alignRight={['qty', 'sessions', 'unitPrice'].includes(column)}
                  canResolve={canResolve}
                >
                  {children}
                </ReqCell>
              );
              const whole = requests.some((r) => r.targetId === i.id && r.fieldName === null && !r.clubResolvedAt);
              return (
                <div
                  key={i.id}
                  className={cn('grid gap-1.5 px-3 min-h-[52px] py-2 items-center border-b border-[#F1F5F5] last:border-b-0 text-[12px] text-[#181c1e]', GRID, whole && 'bg-[#FFFBEB]')}
                >
                  <span className="font-mono text-[11px] text-[#718096]">{String(idx + 1).padStart(2, '0')}</span>
                  <span className="min-w-0 flex flex-col gap-0.5">
                    {cell('title', 'font-bold text-[13px] truncate', i.name)}
                    {cell('description', 'text-[11px] text-[#718096] line-clamp-2', i.description || '—')}
                  </span>
                  {cell('vendor', 'truncate text-[12px]', i.vendorId ? vendors.get(i.vendorId)?.name ?? 'Vendor' : '—')}
                  {cell(
                    'qty',
                    'text-center font-bold leading-tight',
                    <>
                      {Number(i.quantity).toLocaleString('vi-VN')}
                      <span
                        className={cn(
                          'mt-0.5 block mx-auto w-fit rounded px-1.5 py-px text-[9px] font-bold uppercase',
                          perPerson ? 'bg-[#E6F4EA] text-[#0B6B38]' : 'bg-[#EDF2F7] text-[#4A5568]',
                        )}
                        title={perPerson ? `${Number(i.quantity)} × ${participants} participants = ${Number(i.quantity) * participants}` : 'Fixed quantity'}
                      >
                        {perPerson ? `Per pax ×${participants}` : 'Fixed'}
                      </span>
                    </>,
                  )}
                  {cell('sessions', 'text-center font-mono text-[11px]', i.sessionCount)}
                  {cell('unitPrice', 'text-right', formatVnd(i.unitPrice))}
                  <span className="text-right font-bold">{formatVnd(i.lineTotal ?? 0)}</span>
                  <span className="flex items-center justify-end gap-0.5">
                    {showActions && editable && deleting !== i.id && (
                      <>
                        <button
                          type="button"
                          disabled={Boolean(editing)}
                          onClick={() =>
                            setEditing({
                              id: i.id,
                              draft: {
                                name: i.name,
                                description: i.description ?? '',
                                vendorId: i.vendorId ?? '',
                                quantityMode: i.quantityMode,
                                quantity: Number(i.quantity),
                                unitPrice: Number(i.unitPrice),
                              },
                            })
                          }
                          className="p-1.5 rounded text-[#718096] hover:text-[#103633] hover:bg-[#EEF5F4] disabled:opacity-30"
                          title="Edit item"
                        >
                          <Pencil size={13} />
                        </button>
                        <button type="button" onClick={() => setDeleting(i.id)} className="p-1.5 rounded text-[#A0AEC0] hover:text-red-500 hover:bg-red-50" title="Delete item">
                          <Trash2 size={13} />
                        </button>
                      </>
                    )}
                    {deleting === i.id && (
                      <span className="flex items-center gap-1 text-[11px]">
                        <button
                          type="button"
                          onClick={() => confirmDelete(i.id)}
                          disabled={remove.isPending}
                          className="rounded bg-[#C53030] px-1.5 py-0.5 font-bold text-white hover:bg-[#9B2C2C]"
                        >
                          Delete
                        </button>
                        <button type="button" onClick={() => setDeleting(null)} className="text-[#718096] hover:text-[#181c1e]" title="Keep">
                          <X size={13} />
                        </button>
                      </span>
                    )}
                  </span>
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
