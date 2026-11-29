import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button, ConfirmDialog, LoadingBlock, Modal, inputClass } from '@/components/common/kit';
import { apiErrorMessage } from '@/utils/api-error';
import type { Item, ItemSelection, QuantityMode } from '@/types/planning';
import { planningApi, type ItemInput } from '../api/planningApi';
import {
  useCategories,
  useEventVendors,
  useItems,
  usePlanningMutation,
  useSelections,
  useVendors,
} from '../api/usePlanning';
import { useEventOwner } from '../hooks/useEventOwner';
import { VndAmount } from './VndAmount';

type Session = { id: string; date: string; startTime: string; endTime: string };
type Line = {
  item: Item;
  selection: ItemSelection;
  quantity: number;
  total: number;
  sessions: number;
};
type FormValue = {
  categoryId: string;
  vendorId: string;
  name: string;
  unit: string;
  quantityMode: QuantityMode;
  quantity: number;
  unitPrice: number;
};

const GRID =
  'grid-cols-[minmax(160px,2fr)_minmax(110px,1fr)_minmax(110px,1fr)_80px_110px_120px_70px]';

/**
 * The budget items of one session.
 * Remove = uncheck the session (item_selection); add = a new item used on this session;
 * edit = all sessions (the item itself) or this session only (unchecked here, changed copy created).
 */
export function SessionItemsDialog({
  eventId,
  participants,
  session,
  onClose,
}: {
  eventId: string;
  participants: number;
  session: Session;
  onClose: () => void;
}) {
  const { canEdit } = useEventOwner();
  const items = useItems(eventId);
  const itemIds = useMemo(() => (items.data ?? []).map((i) => i.id), [items.data]);
  const selections = useSelections(itemIds);
  const categories = useCategories(eventId);
  const eventVendors = useEventVendors(eventId);
  const vendors = useVendors();
  const categoryName = new Map((categories.data ?? []).map((c) => [c.id, c.name]));
  const vendorName = new Map((vendors.data ?? []).map((v) => [v.id, v.name]));

  const lines = useMemo<Line[]>(() => {
    const all = selections.data ?? [];
    return (items.data ?? []).flatMap((item) => {
      const selection = all.find((s) => s.itemId === item.id && s.occurrenceId === session.id);
      if (!selection) return [];
      const units = Number(selection.quantityOverride ?? item.quantity);
      const quantity = item.quantityMode === 'PER_PARTICIPANT' ? units * participants : units;
      return [
        {
          item,
          selection,
          quantity,
          total: quantity * Number(item.unitPrice),
          sessions: all.filter((s) => s.itemId === item.id).length,
        },
      ];
    });
  }, [items.data, selections.data, session.id, participants]);
  const total = lines.reduce((sum, l) => sum + l.total, 0);

  const [form, setForm] = useState<{ line: Line | null } | null>(null);
  const [removing, setRemoving] = useState<Line | null>(null);
  const remove = usePlanningMutation((selectionId: string) =>
    planningApi.removeSelection(selectionId),
  );
  const loading = items.isLoading || (itemIds.length > 0 && selections.isLoading);

  const when = `${new Date(`${session.date}T00:00:00`).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })} · ${session.startTime} – ${session.endTime}`;

  return (
    <Modal
      title={`Session items · ${when}`}
      onClose={onClose}
      width="max-w-4xl"
      footer={
        <>
          <span className="text-[13px] text-text-muted">
            {lines.length} item{lines.length === 1 ? '' : 's'} · Session budget{' '}
            <VndAmount amount={total} size="sm" className="text-[#103633]" />
          </span>
          <span className="flex-1" />
          {canEdit && (
            <Button
              onClick={() => setForm({ line: null })}
              disabled={!categories.data?.length}
              title={categories.data?.length ? undefined : 'Add a category to the event first'}
            >
              <Plus size={14} /> Add item
            </Button>
          )}
        </>
      }
    >
      {loading ? (
        <LoadingBlock />
      ) : lines.length === 0 ? (
        <p className="px-5 py-10 text-center text-[13px] text-text-muted">
          No item is bought for this session.
        </p>
      ) : (
        <div>
          <div
            className={`grid ${GRID} gap-3 bg-[#F7FAFA] px-5 py-2.5 text-[10px] font-bold tracking-wider text-text-muted uppercase`}
          >
            <span>Item</span>
            <span>Category</span>
            <span>Vendor</span>
            <span className="text-right">Qty</span>
            <span className="text-right">Unit price</span>
            <span className="text-right">Total</span>
            <span />
          </div>
          {lines.map((l) => (
            <div
              key={l.item.id}
              className={`grid ${GRID} items-center gap-3 border-t border-[#F1F5F5] px-5 py-3 text-[13px]`}
            >
              <span className="min-w-0">
                <span className="block truncate font-semibold text-text-primary">
                  {l.item.name}
                </span>
                <span className="block text-[11px] text-text-muted">
                  {l.sessions > 1 ? `Used in ${l.sessions} sessions` : 'Only this session'}
                </span>
              </span>
              <span className="truncate text-text-secondary">
                {categoryName.get(l.item.categoryId) ?? '—'}
              </span>
              <span className="truncate text-text-secondary">
                {l.item.vendorId ? (vendorName.get(l.item.vendorId) ?? '…') : '—'}
              </span>
              <span className="text-right tabular-nums">
                {l.quantity.toLocaleString('vi-VN')}
                {l.item.unit && (
                  <span className="ml-1 text-[11px] text-text-muted">{l.item.unit}</span>
                )}
              </span>
              <span className="text-right tabular-nums">
                <VndAmount amount={Number(l.item.unitPrice)} size="sm" />
              </span>
              <span className="text-right font-semibold tabular-nums">
                <VndAmount amount={l.total} size="sm" />
              </span>
              <span className="flex items-center justify-end gap-0.5">
                {canEdit && (
                  <>
                    <button
                      type="button"
                      onClick={() => setForm({ line: l })}
                      className="rounded p-1.5 text-text-muted hover:bg-[#F7FAFA] hover:text-[#103633]"
                      title="Edit"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setRemoving(l)}
                      className="rounded p-1.5 text-text-muted hover:bg-[#FFF5F5] hover:text-[#C53030]"
                      title="Remove from this session"
                    >
                      <Trash2 size={14} />
                    </button>
                  </>
                )}
              </span>
            </div>
          ))}
        </div>
      )}

      {form && (
        <ItemFormDialog
          eventId={eventId}
          sessionId={session.id}
          line={form.line}
          categories={categories.data ?? []}
          vendorOptions={(eventVendors.data ?? []).map((ev) => ({
            id: ev.vendorId,
            name: vendorName.get(ev.vendorId) ?? '…',
          }))}
          onClose={() => setForm(null)}
        />
      )}
      {removing && (
        <ConfirmDialog
          title="Remove from this session"
          message={
            <>
              Remove <b>{removing.item.name}</b> from this session?{' '}
              {removing.sessions > 1
                ? `It stays in its ${removing.sessions - 1} other session(s).`
                : 'It is not used in any other session.'}
            </>
          }
          confirmLabel="Remove"
          danger
          busy={remove.isPending}
          onCancel={() => setRemoving(null)}
          onConfirm={() =>
            remove.mutate(removing.selection.id, {
              onSuccess: () => {
                toast.success('Removed from this session');
                setRemoving(null);
              },
              onError: (e) => toast.error(apiErrorMessage(e)),
            })
          }
        />
      )}
    </Modal>
  );
}

// ─── add / edit ──────────────────────────────────────────────────────────────

function ItemFormDialog({
  eventId,
  sessionId,
  line,
  categories,
  vendorOptions,
  onClose,
}: {
  eventId: string;
  sessionId: string;
  line: Line | null;
  categories: Array<{ id: string; name: string }>;
  vendorOptions: Array<{ id: string; name: string }>;
  onClose: () => void;
}) {
  const item = line?.item;
  const [initial] = useState<FormValue>(() => ({
    categoryId: item?.categoryId ?? categories[0]?.id ?? '',
    vendorId: item?.vendorId ?? '',
    name: item?.name ?? '',
    unit: item?.unit ?? '',
    quantityMode: item?.quantityMode ?? 'FIXED',
    // the quantity of this session (its override when it has one)
    quantity: line ? Number(line.selection.quantityOverride ?? item!.quantity) : 1,
    unitPrice: item ? Number(item.unitPrice) : 0,
  }));
  const [value, setValue] = useState<FormValue>(initial);
  const [askScope, setAskScope] = useState(false);
  const set = <K extends keyof FormValue>(k: K, v: FormValue[K]) =>
    setValue((f) => ({ ...f, [k]: v }));
  const body = (): ItemInput => ({
    categoryId: value.categoryId,
    vendorId: value.vendorId || null,
    name: value.name.trim(),
    unit: value.unit.trim() || null,
    quantityMode: value.quantityMode,
    quantity: value.quantity,
    unitPrice: value.unitPrice,
  });

  const save = usePlanningMutation(async (scope: 'new' | 'all' | 'one') => {
    if (scope === 'new')
      return planningApi.createItem(eventId, { ...body(), occurrenceIds: [sessionId] });
    if (scope === 'one') return planningApi.detachItem(item!.id, sessionId, body());
    const saved = await planningApi.updateItem(item!.id, body());
    // the session's own quantity no longer applies once the item's quantity is changed for all
    if (
      line!.selection.quantityOverride !== null &&
      value.quantity !== Number(line!.selection.quantityOverride)
    ) {
      await planningApi.updateSelection(line!.selection.id, null);
    }
    return saved;
  });
  const run = (scope: 'new' | 'all' | 'one') =>
    save.mutate(scope, {
      onSuccess: () => {
        toast.success(
          scope === 'new'
            ? 'Item added to this session'
            : scope === 'one'
              ? 'Item changed for this session'
              : 'Item changed for all its sessions',
        );
        onClose();
      },
      onError: (e) => toast.error(apiErrorMessage(e)),
    });
  const changed =
    !item ||
    (Object.keys(initial) as Array<keyof FormValue>).some((k) =>
      typeof initial[k] === 'string'
        ? String(initial[k]).trim() !== String(value[k]).trim()
        : Number(initial[k]) !== Number(value[k]),
    );
  const submit = () => {
    if (!item) return run('new');
    if (!changed) return;
    if (line!.sessions > 1) return setAskScope(true);
    run('all'); // only used here: change the item itself
  };
  const valid = value.name.trim() && value.categoryId && value.quantity > 0 && value.unitPrice >= 0;

  if (askScope && line)
    return (
      <Modal
        title="Apply the change to"
        onClose={() => setAskScope(false)}
        width="max-w-sm"
      >
        <div className="flex flex-col gap-2 p-5">
          <ScopeOption title="Only this session" busy={save.isPending} onClick={() => run('one')} />
          <ScopeOption
            title={`All ${line.sessions} sessions`}
            busy={save.isPending}
            onClick={() => run('all')}
          />
        </div>
      </Modal>
    );

  return (
    <Modal
      title={item ? 'Edit item' : 'Add item to this session'}
      onClose={onClose}
      width="max-w-lg"
      footer={
        <>
          <span className="flex-1" />
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={!valid || !changed || save.isPending} onClick={submit}>
            {item ? 'Save' : 'Add item'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4 p-5">
        <Field label="Name">
          <input
            autoFocus
            value={value.name}
            maxLength={200}
            onChange={(e) => set('name', e.target.value)}
            className={inputClass}
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Category">
            <select
              value={value.categoryId}
              onChange={(e) => set('categoryId', e.target.value)}
              className={inputClass}
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Vendor">
            <select
              value={value.vendorId}
              onChange={(e) => set('vendorId', e.target.value)}
              className={inputClass}
            >
              <option value="">No vendor</option>
              {vendorOptions.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <div className="grid grid-cols-[1.2fr_1fr_1fr] gap-3">
          <Field label="Quantity">
            <div className="flex gap-1.5">
              <input
                type="number"
                min={0.01}
                step="any"
                value={value.quantity}
                onChange={(e) => set('quantity', Number(e.target.value))}
                className={inputClass}
              />
              <select
                value={value.quantityMode}
                onChange={(e) => set('quantityMode', e.target.value as QuantityMode)}
                className={cn(inputClass, 'w-auto')}
              >
                <option value="FIXED">Fixed</option>
                <option value="PER_PARTICIPANT">Per person</option>
              </select>
            </div>
          </Field>
          <Field label="Unit">
            <input
              value={value.unit}
              maxLength={30}
              onChange={(e) => set('unit', e.target.value)}
              className={inputClass}
              placeholder="pcs, set…"
            />
          </Field>
          <Field label="Unit price (₫)">
            <input
              type="number"
              min={0}
              step={1000}
              value={value.unitPrice}
              onChange={(e) => set('unitPrice', Number(e.target.value))}
              className={inputClass}
            />
          </Field>
        </div>
      </div>
    </Modal>
  );
}

function ScopeOption({
  title,
  busy,
  onClick,
}: {
  title: string;
  busy: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={busy}
      onClick={onClick}
      className="rounded-md border border-[#E2E8F0] px-4 py-3 text-left transition-colors hover:border-[#103633] hover:bg-[#F3F8F7] disabled:opacity-50"
    >
      <span className="block text-[13px] font-bold text-text-primary">{title}</span>
    </button>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[11px] font-bold tracking-wider text-text-muted uppercase">
        {label}
      </span>
      {children}
    </label>
  );
}
