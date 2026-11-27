import { useState } from 'react';
import { toast } from 'sonner';
import { Check, ShoppingCart, Pencil, Trash2, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatVnd } from '@/utils/format';
import { getApiErrorMessage } from '@/utils/api-error';
import type { AnnualPurchaseItem, ReviewItem, Vendor } from '@/types/planning';
import { planningApi } from '../api/planningApi';
import { usePlanningMutation } from '../api/usePlanning';
import { VendorSelect } from './VendorSelect';
import { ReqCell } from './WorkbenchItems';

/** Which column a requested annual purchase field is shown in. */
const ANNUAL_COLUMN: Record<string, string> = {
  name: 'title',
  description: 'description',
  vendorId: 'vendor',
  quantity: 'qty',
  expectedMonth: 'qty',
  unitPrice: 'unitPrice',
};
/** Laid out to fit half the page (original and current side by side). */
const GRID = 'grid-cols-[20px_minmax(100px,1.6fr)_minmax(80px,1fr)_56px_78px_86px_48px]';
const FIELD = 'w-full h-8 bg-white rounded border border-[#CBD5E0] px-2 text-[12px] focus:outline-none focus:border-[#103633] focus:ring-1 focus:ring-[#103633]';

interface Draft {
  name: string;
  description: string;
  vendorId: string;
  quantity: number;
  unitPrice: number;
}

/**
 * The plan's annual purchases in the workbench.
 * - original: the round as sent; requested fields highlighted (hover = reason + chat).
 * - current: the live plan; pencil edits a line in place and saves it at once, trash deletes it.
 */
export function WorkbenchAnnual({
  mode,
  items,
  vendors,
  requests = [],
  chatCount,
  onChat,
  canResolve = false,
  editable = false,
}: {
  mode: 'original' | 'current';
  items: AnnualPurchaseItem[];
  vendors: Map<string, Vendor>;
  requests?: ReviewItem[];
  chatCount?: (id: string) => number;
  onChat?: (r: ReviewItem, itemName: string) => void;
  canResolve?: boolean;
  editable?: boolean;
}) {
  const [editing, setEditing] = useState<{ id: string; draft: Draft } | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const update = usePlanningMutation(({ id, body }: { id: string; body: Partial<AnnualPurchaseItem> }) => planningApi.updateAnnual(id, body));
  const remove = usePlanningMutation((id: string) => planningApi.deleteAnnual(id));
  const total = items.reduce((sum, i) => sum + Number(i.unitPrice) * Number(i.quantity), 0);
  const reqsOf = (id: string, column: string) =>
    requests.filter((r) => r.targetId === id && (r.fieldName === null ? column === 'title' : ANNUAL_COLUMN[r.fieldName] === column));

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
          quantity: Math.max(1, Math.round(Number(d.quantity) || 1)),
          unitPrice: Math.max(0, Number(d.unitPrice) || 0),
        },
      },
      {
        onSuccess: () => {
          toast.success('Annual purchase saved.');
          setEditing(null);
        },
        onError: (e) => toast.error(getApiErrorMessage(e, 'Could not save the annual purchase.')),
      },
    );
  };
  const confirmDelete = (id: string) =>
    remove.mutate(id, {
      onSuccess: () => {
        toast.success('Annual purchase deleted.');
        setDeleting(null);
      },
      onError: (e) => toast.error(getApiErrorMessage(e, 'Could not delete the annual purchase.')),
    });

  return (
    <div className="bg-white rounded-lg border border-[#E2E8F0]">
      <div className="flex items-center justify-between px-4 py-3 bg-[#FAFCFC] border-b border-[#EDF2F7] rounded-t-lg">
        <span className="flex items-center gap-2">
          <ShoppingCart size={15} className="text-[#103633]" />
          <span className="text-[13px] font-bold uppercase tracking-wide text-[#181c1e]">Annual purchases</span>
          <span className="text-[11px] text-[#718096]">({items.length} items)</span>
        </span>
        <span className="text-[12px] text-[#718096]">
          <span className="font-bold text-[#181c1e]">{formatVnd(total)}</span> VND
        </span>
      </div>
      {items.length === 0 ? (
        <p className="py-8 text-center text-[13px] text-text-muted">No annual purchase.</p>
      ) : (
        <>
          <div className={cn('grid gap-1.5 px-3 py-2.5 border-b border-[#EDF2F7] text-[9px] font-bold uppercase tracking-wider text-[#718096]', GRID)}>
            <span>#</span>
            <span>Title / description</span>
            <span>Vendor</span>
            <span className="text-center">Qty</span>
            <span className="text-right">Unit price</span>
            <span className="text-right">Total</span>
            <span />
          </div>
          {items.map((i, idx) => {
            if (editing?.id === i.id) {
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
                  <input type="number" min={1} step={1} value={d.quantity} onChange={(e) => set({ quantity: Number(e.target.value) })} className={cn(FIELD, 'text-center font-bold px-1')} />
                  <input type="number" min={0} step={1000} value={d.unitPrice} onChange={(e) => set({ unitPrice: Number(e.target.value) })} className={cn(FIELD, 'text-right')} />
                  <span className="text-right font-bold">{formatVnd(Number(d.unitPrice) * Number(d.quantity))}</span>
                  <span className="flex items-center justify-end gap-1">
                    <button type="button" onClick={() => setEditing(null)} className="p-1 rounded text-[#718096] hover:bg-white" title="Cancel">
                      <X size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={save}
                      disabled={!d.name.trim() || update.isPending}
                      className="p-1 rounded bg-[#103633] text-white hover:bg-[#164844] disabled:bg-[#A0AEC0]"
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
                alignRight={['qty', 'unitPrice'].includes(column)}
                canResolve={canResolve}
              >
                {children}
              </ReqCell>
            );
            return (
              <div key={i.id} className={cn('grid gap-1.5 px-3 min-h-[52px] py-2 items-center border-b border-[#F1F5F5] last:border-b-0 text-[12px] text-[#181c1e]', GRID)}>
                <span className="font-mono text-[11px] text-[#718096]">{String(idx + 1).padStart(2, '0')}</span>
                <span className="min-w-0 flex flex-col gap-0.5">
                  {cell('title', 'font-bold text-[13px] truncate', i.name)}
                  {cell('description', 'text-[11px] text-[#718096] line-clamp-2', i.description || '—')}
                </span>
                {cell('vendor', 'truncate text-[12px]', i.vendorId ? vendors.get(i.vendorId)?.name ?? 'Vendor' : '—')}
                {cell('qty', 'text-center font-bold', Number(i.quantity).toLocaleString('vi-VN'))}
                {cell('unitPrice', 'text-right', formatVnd(i.unitPrice))}
                <span className="text-right font-bold">{formatVnd(Number(i.unitPrice) * Number(i.quantity))}</span>
                <span className="flex items-center justify-end gap-0.5">
                  {mode === 'current' && editable && deleting !== i.id && (
                    <>
                      <button
                        type="button"
                        disabled={Boolean(editing)}
                        onClick={() =>
                          setEditing({
                            id: i.id,
                            draft: { name: i.name, description: i.description ?? '', vendorId: i.vendorId ?? '', quantity: Number(i.quantity), unitPrice: Number(i.unitPrice) },
                          })
                        }
                        className="p-1.5 rounded text-[#718096] hover:text-[#103633] hover:bg-[#EEF5F4] disabled:opacity-30"
                        title="Edit annual purchase"
                      >
                        <Pencil size={13} />
                      </button>
                      <button type="button" onClick={() => setDeleting(i.id)} className="p-1.5 rounded text-[#A0AEC0] hover:text-red-500 hover:bg-red-50" title="Delete annual purchase">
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
        </>
      )}
    </div>
  );
}
