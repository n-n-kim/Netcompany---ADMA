import {
  CalendarDays,
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  FolderOpen,
  Package,
  Plus,
  Trash2,
} from 'lucide-react';
import type {
  BudgetPlanGroupInput,
  BudgetPlanGroupType,
  BudgetPlanItemInput,
  BudgetPlanScheduleType,
} from '@/features/budget-plan/types';
import { formatVnd } from '@/features/budget-plan/utils';

export type BudgetPlanBuilderItem = BudgetPlanItemInput & { clientId: string };
export type BudgetPlanBuilderGroup = Omit<BudgetPlanGroupInput, 'items'> & {
  clientId: string;
  items: BudgetPlanBuilderItem[];
};

interface BudgetPlanSectionEditorProps {
  type: BudgetPlanGroupType;
  groups: BudgetPlanBuilderGroup[];
  expandedGroupIds: Set<string>;
  isEditable: boolean;
  onAddGroup: () => void;
  onToggleGroup: (groupId: string) => void;
  onExpandAll: () => void;
  onCollapseAll: () => void;
  onUpdateGroup: (groupId: string, patch: Partial<BudgetPlanBuilderGroup>) => void;
  onRemoveGroup: (groupId: string) => void;
  onAddItem: (groupId: string) => void;
  onUpdateItem: (groupId: string, itemId: string, patch: Partial<BudgetPlanBuilderItem>) => void;
  onRemoveItem: (groupId: string, itemId: string) => void;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const fieldClass =
  'h-10 w-full rounded-md border border-border-default bg-white px-3 text-sm outline-none transition focus:border-pine-700 focus:ring-2 focus:ring-pine-700/10 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-text-muted';

export function BudgetPlanSectionEditor({
  type,
  groups,
  expandedGroupIds,
  isEditable,
  onAddGroup,
  onToggleGroup,
  onExpandAll,
  onCollapseAll,
  onUpdateGroup,
  onRemoveGroup,
  onAddItem,
  onUpdateItem,
  onRemoveItem,
}: BudgetPlanSectionEditorProps) {
  const isEvent = type === 'EVENT';
  const itemCount = groups.reduce((sum, group) => sum + group.items.length, 0);
  const sectionTotal = groups.reduce((sum, group) => sum + getGroupSubtotal(group), 0);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-4 rounded-md border border-border-default bg-white p-5 shadow-card">
        <div className="flex min-w-0 items-start gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-md bg-pine-50 text-pine-800">
            {isEvent ? <CalendarDays size={20} /> : <Package size={20} />}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-headline-md">{isEvent ? 'Events' : 'Annual purchases'}</h2>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold tracking-[0.04em] text-text-muted uppercase">
                {groups.length} sections · {itemCount} items
              </span>
            </div>
            <p className="mt-1 max-w-3xl text-sm text-text-muted">
              {isEvent
                ? 'Create one section for each activity, tournament, workshop or recurring club event.'
                : 'Group equipment, services and shared operating costs that are not allocated to a specific event.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="mr-2 hidden text-right sm:block">
            <p className="text-[10px] font-bold tracking-[0.08em] text-text-muted uppercase">
              Section total
            </p>
            <p className="text-financial-md">{formatVnd(sectionTotal)}</p>
          </div>
          {groups.length > 0 && (
            <>
              <button
                type="button"
                onClick={onExpandAll}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border-default bg-white px-3 text-xs font-semibold text-text-secondary hover:bg-slate-50"
              >
                <ChevronsUpDown size={14} /> Expand all
              </button>
              <button
                type="button"
                onClick={onCollapseAll}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border-default bg-white px-3 text-xs font-semibold text-text-secondary hover:bg-slate-50"
              >
                <ChevronsDownUp size={14} /> Collapse all
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onAddGroup}
            disabled={!isEditable}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-pine-800 px-3.5 text-xs font-semibold text-white hover:bg-pine-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus size={15} /> {isEvent ? 'Add event section' : 'Add purchase section'}
          </button>
        </div>
      </div>

      {groups.length === 0 ? (
        <div className="rounded-md border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <div className="mx-auto flex size-12 items-center justify-center rounded-md bg-pine-50 text-pine-800">
            {isEvent ? <CalendarDays size={22} /> : <Package size={22} />}
          </div>
          <h3 className="mt-3 font-semibold">
            No {isEvent ? 'event' : 'annual purchase'} sections yet
          </h3>
          <p className="mx-auto mt-1 max-w-xl text-sm text-text-muted">
            {isEvent
              ? 'Add an event section, then break its estimate down into venue, catering, equipment and other line items.'
              : 'Add a purchase section for equipment, subscriptions, maintenance or other club-wide costs.'}
          </p>
          <button
            type="button"
            onClick={onAddGroup}
            disabled={!isEditable}
            className="mt-5 inline-flex h-9 items-center gap-1.5 rounded-md border border-pine-800 bg-white px-4 text-xs font-semibold text-pine-800 hover:bg-pine-50 disabled:opacity-50"
          >
            <Plus size={15} /> Create first section
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {groups.map((group, index) => (
            <BudgetGroupEditor
              key={group.clientId}
              group={group}
              sectionNumber={index + 1}
              expanded={expandedGroupIds.has(group.clientId)}
              isEditable={isEditable}
              onToggle={() => onToggleGroup(group.clientId)}
              onChange={(patch) => onUpdateGroup(group.clientId, patch)}
              onRemove={() => onRemoveGroup(group.clientId)}
              onAddItem={() => onAddItem(group.clientId)}
              onUpdateItem={(itemId, patch) => onUpdateItem(group.clientId, itemId, patch)}
              onRemoveItem={(itemId) => onRemoveItem(group.clientId, itemId)}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function BudgetGroupEditor({
  group,
  sectionNumber,
  expanded,
  isEditable,
  onToggle,
  onChange,
  onRemove,
  onAddItem,
  onUpdateItem,
  onRemoveItem,
}: {
  group: BudgetPlanBuilderGroup;
  sectionNumber: number;
  expanded: boolean;
  isEditable: boolean;
  onToggle: () => void;
  onChange: (patch: Partial<BudgetPlanBuilderGroup>) => void;
  onRemove: () => void;
  onAddItem: () => void;
  onUpdateItem: (itemId: string, patch: Partial<BudgetPlanBuilderItem>) => void;
  onRemoveItem: (itemId: string) => void;
}) {
  const isEvent = group.type === 'EVENT';
  const subtotal = getGroupSubtotal(group);

  return (
    <article className="overflow-hidden rounded-md border border-border-default bg-white shadow-card">
      <div className="flex min-h-14 items-center gap-3 bg-slate-50 px-4 py-3">
        <button
          type="button"
          onClick={onToggle}
          className="flex size-7 shrink-0 items-center justify-center rounded-md text-pine-800 hover:bg-pine-50"
          aria-label={expanded ? 'Collapse section' : 'Expand section'}
        >
          {expanded ? <ChevronDown size={17} /> : <ChevronRight size={17} />}
        </button>
        <FolderOpen size={18} className="shrink-0 text-pine-800" />
        <button type="button" onClick={onToggle} className="min-w-0 flex-1 text-left">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-bold tracking-[0.01em] uppercase">
              {sectionNumber}. {group.name || 'Untitled section'}
            </span>
            <span className="text-[11px] font-semibold tracking-[0.04em] text-text-muted uppercase">
              {group.items.length} {group.items.length === 1 ? 'item' : 'items'}
            </span>
          </div>
          <p className="mt-0.5 truncate text-xs text-text-muted">
            {group.description ||
              (isEvent ? 'Event budget breakdown' : 'Club-wide annual purchases')}
          </p>
        </button>
        <div className="hidden rounded-md border border-border-default bg-white px-3 py-1.5 text-right sm:block">
          <span className="mr-2 text-[10px] font-bold tracking-[0.07em] text-text-muted uppercase">
            Subtotal
          </span>
          <span className="text-financial-md">{formatVnd(subtotal)}</span>
        </div>
        <button
          type="button"
          onClick={onRemove}
          disabled={!isEditable}
          className="flex size-8 shrink-0 items-center justify-center rounded-md text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
          aria-label="Remove section"
        >
          <Trash2 size={15} />
        </button>
      </div>

      {expanded && (
        <div className="border-t border-border-default">
          <div className="grid gap-4 border-b border-border-subtle bg-white p-4 md:grid-cols-2 xl:grid-cols-4">
            <Field label="Section name" wide>
              <input
                className={fieldClass}
                value={group.name}
                onChange={(event) => onChange({ name: event.target.value })}
                disabled={!isEditable}
                placeholder={isEvent ? 'e.g. Annual badminton tournament' : 'e.g. Annual equipment'}
              />
            </Field>

            {isEvent ? (
              <>
                <Field label="Schedule">
                  <select
                    className={fieldClass}
                    value={group.scheduleType}
                    onChange={(event) =>
                      onChange({
                        scheduleType: event.target.value as BudgetPlanScheduleType,
                      })
                    }
                    disabled={!isEditable}
                  >
                    <option value="ONE_TIME">One-time</option>
                    <option value="WEEKLY">Weekly</option>
                    <option value="MONTHLY">Monthly</option>
                  </select>
                </Field>
                <Field label="Participants">
                  <input
                    type="number"
                    min="1"
                    className={fieldClass}
                    value={group.participants ?? ''}
                    onChange={(event) =>
                      onChange({ participants: Number(event.target.value) || undefined })
                    }
                    disabled={!isEditable}
                  />
                </Field>
                <Field label="Start date">
                  <input
                    type="date"
                    className={fieldClass}
                    value={group.startDate ?? ''}
                    onChange={(event) => onChange({ startDate: event.target.value })}
                    disabled={!isEditable}
                  />
                </Field>
                <Field label="End date">
                  <input
                    type="date"
                    className={fieldClass}
                    value={group.endDate ?? ''}
                    onChange={(event) => onChange({ endDate: event.target.value })}
                    disabled={!isEditable}
                  />
                </Field>
                <Field label="Event purpose" wide>
                  <input
                    className={fieldClass}
                    value={group.description ?? ''}
                    onChange={(event) => onChange({ description: event.target.value })}
                    disabled={!isEditable}
                    placeholder="Describe the activity and expected outcome"
                  />
                </Field>
              </>
            ) : (
              <Field label="Spending purpose" wide>
                <input
                  className={fieldClass}
                  value={group.description ?? ''}
                  onChange={(event) => onChange({ description: event.target.value })}
                  disabled={!isEditable}
                  placeholder="Describe what this purchase section covers"
                />
              </Field>
            )}
          </div>

          <div className="overflow-x-auto">
            <div className="min-w-[1050px]">
              <div className="grid grid-cols-[44px_minmax(210px,1.6fr)_minmax(130px,1fr)_100px_145px_90px_105px_150px_48px] items-center gap-3 border-b border-border-default bg-slate-50/70 px-4 py-2.5 text-[10px] font-bold tracking-[0.06em] text-text-muted uppercase">
                <span>#</span>
                <span>Item name</span>
                <span>Category</span>
                <span>Unit</span>
                <span className="text-right">Unit price</span>
                <span className="text-right">Qty</span>
                <span className="text-right">Occurrences</span>
                <span className="text-right">Total</span>
                <span />
              </div>

              {group.items.length === 0 ? (
                <div className="px-5 py-10 text-center text-sm text-text-muted">
                  This section does not have any budget items yet.
                </div>
              ) : (
                group.items.map((item, itemIndex) => (
                  <BudgetItemEditor
                    key={item.clientId}
                    item={item}
                    index={itemIndex + 1}
                    showMonths={isEvent && group.scheduleType === 'MONTHLY'}
                    isEditable={isEditable}
                    onChange={(patch) => onUpdateItem(item.clientId, patch)}
                    onRemove={() => onRemoveItem(item.clientId)}
                  />
                ))
              )}
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-border-subtle bg-slate-50/50 px-4 py-3">
            <button
              type="button"
              onClick={onAddItem}
              disabled={!isEditable}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border-default bg-white px-3 text-xs font-semibold text-pine-800 hover:bg-pine-50 disabled:opacity-50"
            >
              <Plus size={14} /> Add line item
            </button>
            <p className="text-xs text-text-muted sm:hidden">Subtotal: {formatVnd(subtotal)}</p>
            <p className="hidden text-xs text-text-muted sm:block">
              {group.items.length} line {group.items.length === 1 ? 'item' : 'items'} in this
              section
            </p>
          </div>
        </div>
      )}
    </article>
  );
}

function BudgetItemEditor({
  item,
  index,
  showMonths,
  isEditable,
  onChange,
  onRemove,
}: {
  item: BudgetPlanBuilderItem;
  index: number;
  showMonths: boolean;
  isEditable: boolean;
  onChange: (patch: Partial<BudgetPlanBuilderItem>) => void;
  onRemove: () => void;
}) {
  const total = item.unitPrice * item.quantity * item.occurrences;

  return (
    <div className="border-b border-border-subtle last:border-b-0">
      <div className="grid grid-cols-[44px_minmax(210px,1.6fr)_minmax(130px,1fr)_100px_145px_90px_105px_150px_48px] items-center gap-3 px-4 py-3">
        <span className="font-mono text-xs text-text-muted">{String(index).padStart(2, '0')}</span>
        <input
          className={fieldClass}
          value={item.name}
          onChange={(event) => onChange({ name: event.target.value })}
          disabled={!isEditable}
          aria-label={`Item ${index} name`}
        />
        <input
          className={fieldClass}
          value={item.category}
          onChange={(event) => onChange({ category: event.target.value })}
          disabled={!isEditable}
          aria-label={`Item ${index} category`}
        />
        <input
          className={fieldClass}
          value={item.unit}
          onChange={(event) => onChange({ unit: event.target.value })}
          disabled={!isEditable}
          aria-label={`Item ${index} unit`}
        />
        <input
          type="number"
          min="1"
          className={`${fieldClass} text-right font-mono`}
          value={item.unitPrice}
          onChange={(event) => onChange({ unitPrice: Number(event.target.value) })}
          disabled={!isEditable}
          aria-label={`Item ${index} unit price`}
        />
        <input
          type="number"
          min="0.01"
          step="0.01"
          className={`${fieldClass} text-right font-mono`}
          value={item.quantity}
          onChange={(event) => onChange({ quantity: Number(event.target.value) })}
          disabled={!isEditable}
          aria-label={`Item ${index} quantity`}
        />
        <input
          type="number"
          min="1"
          className={`${fieldClass} text-right font-mono`}
          value={item.occurrences}
          onChange={(event) => onChange({ occurrences: Number(event.target.value) })}
          disabled={!isEditable}
          aria-label={`Item ${index} occurrences`}
        />
        <span className="text-financial-md text-right">{formatVnd(total)}</span>
        <button
          type="button"
          onClick={onRemove}
          disabled={!isEditable}
          className="flex size-9 items-center justify-center rounded-md text-red-600 hover:bg-red-50 disabled:opacity-40"
          aria-label={`Remove item ${index}`}
        >
          <Trash2 size={15} />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3 bg-slate-50/60 px-[71px] py-2.5">
        <span className="text-[10px] font-bold tracking-[0.06em] text-text-muted uppercase">
          Notes
        </span>
        <input
          className="h-8 min-w-[260px] flex-1 rounded-md border border-border-default bg-white px-2.5 text-xs outline-none focus:border-pine-700 disabled:bg-slate-50"
          value={item.notes ?? ''}
          onChange={(event) => onChange({ notes: event.target.value || undefined })}
          disabled={!isEditable}
          placeholder="Optional description or assumption"
        />

        {showMonths && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[10px] font-bold tracking-[0.06em] text-text-muted uppercase">
              Active months
            </span>
            {MONTHS.map((month, monthIndex) => {
              const monthNumber = monthIndex + 1;
              const active = item.activeMonths.includes(monthNumber);
              return (
                <button
                  key={month}
                  type="button"
                  disabled={!isEditable}
                  onClick={() =>
                    onChange({
                      activeMonths: active
                        ? item.activeMonths.filter((value) => value !== monthNumber)
                        : [...item.activeMonths, monthNumber].sort((a, b) => a - b),
                    })
                  }
                  className={`h-7 rounded-md border px-2 text-[10px] font-semibold disabled:opacity-50 ${
                    active
                      ? 'border-pine-800 bg-pine-800 text-white'
                      : 'border-border-default bg-white text-text-muted hover:border-pine-700'
                  }`}
                >
                  {month}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function Field({
  label,
  wide,
  children,
}: {
  label: string;
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className={`space-y-1.5 ${wide ? 'md:col-span-2' : ''}`}>
      <span className="text-[11px] font-semibold tracking-[0.04em] text-text-muted uppercase">
        {label}
      </span>
      {children}
    </label>
  );
}

function getGroupSubtotal(group: BudgetPlanBuilderGroup): number {
  return group.items.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity * item.occurrences,
    0,
  );
}
