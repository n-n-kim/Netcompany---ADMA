import { Button } from '@/components/ui/button';
import {
  EventReviewHeader,
  EventReviewStepper,
  RequestChangeDialog,
  budgetCategories,
  chairmanPlanId,
  primaryEventId,
  type EventBudgetCategory,
  type EventBudgetItem,
} from '@/features/events';
import { formatVnd } from '@/utils/format';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  GitBranch,
  List,
  MessageSquare,
  RotateCcw,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';

export default function EventBudgetReviewPage() {
  const [categories, setCategories] = useState<EventBudgetCategory[]>(budgetCategories);
  const [activeCategoryId, setActiveCategoryId] = useState('personnel');
  const [view, setView] = useState<'TREE' | 'LIST'>('TREE');
  const [scope, setScope] = useState<'BASE' | 'OVERRIDES'>('BASE');
  const [changeItem, setChangeItem] = useState<EventBudgetItem | null>(null);

  const allItems = useMemo(() => categories.flatMap((category) => category.items), [categories]);
  const approvedItems = allItems.filter((item) => item.status === 'APPROVED').length;
  const totalBudget = allItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const activeIndex = categories.findIndex((category) => category.id === activeCategoryId);
  const activeCategory = categories[activeIndex];
  const allApproved = approvedItems === allItems.length;

  const patchItem = (itemId: string, status: EventBudgetItem['status']) => {
    setCategories((current) =>
      current.map((category) => ({
        ...category,
        items: category.items.map((item) => (item.id === itemId ? { ...item, status } : item)),
      })),
    );
  };

  const moveCategory = (offset: number) => {
    const next = categories[(activeIndex + offset + categories.length) % categories.length];
    setActiveCategoryId(next.id);
  };

  return (
    <div className="mx-auto flex max-w-[1550px] flex-col gap-5">
      <EventReviewHeader section="Budget Breakdown" />
      <EventReviewStepper
        currentStep={2}
        approvedItems={approvedItems}
        totalItems={allItems.length}
      />

      <div className="flex flex-wrap items-center justify-between gap-3 border-b">
        <div className="flex gap-5">
          <ViewTab
            active={view === 'TREE'}
            icon={<GitBranch />}
            label="Progress tree"
            onClick={() => setView('TREE')}
          />
          <ViewTab
            active={view === 'LIST'}
            icon={<List />}
            label="Item list"
            onClick={() => setView('LIST')}
          />
        </div>
        <p className="pb-3 text-xs text-text-muted">
          Total budgeted:{' '}
          <span className="font-mono font-semibold text-text-primary">
            {formatVnd(totalBudget)} VND
          </span>
        </p>
      </div>

      {view === 'TREE' ? (
        <div className="grid gap-5 xl:grid-cols-[420px_1fr]">
          <section className="self-start rounded-lg border bg-white p-4 shadow-card">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold uppercase">Category review tree</h2>
                <p className="mt-1 text-xs text-text-muted">
                  Select a category to inspect and review items.
                </p>
              </div>
              <span className="rounded bg-slate-100 px-2 py-1 text-[10px] font-bold">
                {categories.length} folders
              </span>
            </div>
            <div className="mt-4 grid grid-cols-2 rounded-lg bg-slate-100 p-1">
              <button
                onClick={() => setScope('BASE')}
                className={`rounded-md px-3 py-2 text-xs font-semibold ${scope === 'BASE' ? 'bg-white text-pine-800 shadow-sm' : 'text-text-muted'}`}
              >
                Event template
              </button>
              <button
                onClick={() => setScope('OVERRIDES')}
                className={`rounded-md px-3 py-2 text-xs font-semibold ${scope === 'OVERRIDES' ? 'bg-white text-pine-800 shadow-sm' : 'text-text-muted'}`}
              >
                Session overrides{' '}
                <span className="ml-1 rounded-full bg-amber-100 px-1.5 text-amber-800">3</span>
              </button>
            </div>
            {scope === 'BASE' ? (
              <div className="mt-4 space-y-2">
                <div className="flex items-center justify-between text-[10px] font-semibold text-text-muted uppercase">
                  <span>Event template base items</span>
                  <span>
                    {approvedItems}/{allItems.length} done
                  </span>
                </div>
                {categories.map((category, index) => {
                  const approved = category.items.filter(
                    (item) => item.status === 'APPROVED',
                  ).length;
                  const complete = approved === category.items.length;
                  return (
                    <button
                      key={category.id}
                      onClick={() => setActiveCategoryId(category.id)}
                      className={`flex w-full items-center gap-3 rounded-lg border px-3 py-3 text-left transition ${category.id === activeCategoryId ? 'border-amber-300 bg-amber-50/60' : 'hover:bg-slate-50'}`}
                    >
                      <span
                        className={`flex size-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${complete ? 'bg-emerald-600 text-white' : 'border bg-white text-text-secondary'}`}
                      >
                        {complete ? (
                          <Check className="size-3" />
                        ) : (
                          `${approved}/${category.items.length}`
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs font-semibold">
                          {index + 1}. {category.name}
                        </span>
                        <span className="mt-1 block text-[10px] text-text-muted">
                          {approved}/{category.items.length} approved ·{' '}
                          {category.items.reduce((sum, item) => sum + item.sessions, 0)} sessions
                        </span>
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${complete ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}
                      >
                        {complete ? 'Done' : 'In review'}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="mt-4 space-y-2">
                {[
                  'Opening ceremony AV upgrade',
                  'Session 4 extra court',
                  'Finals livestream extension',
                ].map((label, index) => (
                  <button
                    key={label}
                    className="flex w-full items-center gap-3 rounded-lg border px-3 py-3 text-left hover:bg-slate-50"
                  >
                    <span className="flex size-6 items-center justify-center rounded-full bg-amber-100 text-[10px] font-bold text-amber-800">
                      {index + 1}
                    </span>
                    <span className="text-xs font-semibold">{label}</span>
                    <span className="ml-auto text-[9px] font-bold text-amber-700 uppercase">
                      Pending
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>

          <CategoryReview
            category={activeCategory}
            index={activeIndex}
            total={categories.length}
            onPrevious={() => moveCategory(-1)}
            onNext={() => moveCategory(1)}
            onApprove={(item) => patchItem(item.id, 'APPROVED')}
            onUndo={(item) => patchItem(item.id, 'PENDING_REVIEW')}
            onRequestChange={setChangeItem}
          />
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border bg-white shadow-card">
          <table className="w-full min-w-[1050px] text-left text-xs">
            <thead>
              <tr className="header-row">
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Budget item</th>
                <th className="px-4 py-3 text-right">Unit price</th>
                <th className="px-4 py-3 text-center">Quantity</th>
                <th className="px-4 py-3 text-right">Line total</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {categories.flatMap((category) =>
                category.items.map((item) => (
                  <tr key={item.id} className="border-t">
                    <td className="px-4 py-3 text-text-muted">{category.name}</td>
                    <td className="px-4 py-3 font-semibold">
                      {item.name}
                      <p className="font-mono text-[10px] font-normal text-text-muted">
                        {item.code}
                      </p>
                    </td>
                    <td className="cell-financial px-4 py-3">{formatVnd(item.unitPrice)} VND</td>
                    <td className="px-4 py-3 text-center font-mono">{item.quantity}</td>
                    <td className="cell-financial px-4 py-3">
                      {formatVnd(item.unitPrice * item.quantity)} VND
                    </td>
                    <td className="px-4 py-3">
                      <BudgetStatus status={item.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        size="sm"
                        variant={item.status === 'APPROVED' ? 'outline' : 'default'}
                        onClick={() =>
                          patchItem(
                            item.id,
                            item.status === 'APPROVED' ? 'PENDING_REVIEW' : 'APPROVED',
                          )
                        }
                      >
                        {item.status === 'APPROVED' ? 'Undo' : 'Approve'}
                      </Button>
                    </td>
                  </tr>
                )),
              )}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-white px-4 py-3 shadow-card">
        <p className="text-xs text-text-muted">
          Review progress · {approvedItems} of {allItems.length} base items approved
        </p>
        <div className="flex gap-2">
          <Button variant="outline">Save draft</Button>
          <Button
            disabled={!allApproved}
            render={
              <Link to={`/approval-queue/${chairmanPlanId}/events/${primaryEventId}/sign-off`} />
            }
          >
            Complete review &amp; continue →
          </Button>
        </div>
      </div>

      <RequestChangeDialog
        open={Boolean(changeItem)}
        onOpenChange={(open) => !open && setChangeItem(null)}
        target={changeItem ? `Budget item · ${changeItem.name}` : ''}
        onSubmit={() => changeItem && patchItem(changeItem.id, 'CHANGE_REQUESTED')}
      />
    </div>
  );
}

function CategoryReview({
  category,
  index,
  total,
  onPrevious,
  onNext,
  onApprove,
  onUndo,
  onRequestChange,
}: {
  category: EventBudgetCategory;
  index: number;
  total: number;
  onPrevious: () => void;
  onNext: () => void;
  onApprove: (item: EventBudgetItem) => void;
  onUndo: (item: EventBudgetItem) => void;
  onRequestChange: (item: EventBudgetItem) => void;
}) {
  const approved = category.items.filter((item) => item.status === 'APPROVED').length;
  const subtotal = category.items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  return (
    <section className="self-start overflow-hidden rounded-lg border border-amber-300 bg-white shadow-card">
      <div className="flex flex-wrap items-center gap-2 border-b border-amber-200 bg-amber-50/60 px-4 py-3">
        <span className="size-2.5 rounded-full bg-amber-500" />
        <h2 className="font-semibold uppercase">
          Folder {index + 1}: {category.name}
        </h2>
        <span className="rounded border border-amber-300 bg-white px-2 py-0.5 text-[10px] font-bold text-amber-800">
          {approved}/{category.items.length} approved
        </span>
        <p className="ml-auto text-xs text-text-muted">
          Folder subtotal:{' '}
          <span className="font-mono font-semibold text-text-primary">
            {formatVnd(subtotal)} VND
          </span>
        </p>
        <div className="flex">
          <Button size="icon-sm" variant="outline" onClick={onPrevious}>
            <ChevronLeft />
          </Button>
          <Button size="icon-sm" variant="outline" onClick={onNext}>
            <ChevronRight />
          </Button>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[950px] text-left text-xs">
          <thead>
            <tr className="header-row">
              <th className="px-4 py-3">Budget item</th>
              <th className="px-4 py-3 text-right">Unit price</th>
              <th className="px-4 py-3 text-center">Qty</th>
              <th className="px-4 py-3 text-center">Sessions</th>
              <th className="px-4 py-3 text-right">Line total</th>
              <th className="px-4 py-3 text-center">Comments</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Chairman action</th>
            </tr>
          </thead>
          <tbody>
            {category.items.map((item) => (
              <tr key={item.id} className="border-t">
                <td className="px-4 py-3 font-semibold">
                  {item.name}
                  <p className="font-mono text-[10px] font-normal text-text-muted">
                    {item.code} · {category.name}
                  </p>
                </td>
                <td className="cell-financial px-4 py-3">{formatVnd(item.unitPrice)}</td>
                <td className="px-4 py-3 text-center font-mono">{item.quantity}</td>
                <td className="px-4 py-3 text-center">
                  <span className="rounded bg-slate-100 px-2 py-1 font-mono text-[10px]">
                    {item.sessions}/{item.sessions}
                  </span>
                </td>
                <td className="cell-financial px-4 py-3">
                  {formatVnd(item.unitPrice * item.quantity)}
                </td>
                <td className="px-4 py-3 text-center">
                  <span className="inline-flex items-center gap-1 text-text-muted">
                    <MessageSquare className="size-3" />
                    {item.comments}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <BudgetStatus status={item.status} />
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="flex justify-end gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={item.status === 'APPROVED'}
                      onClick={() => onRequestChange(item)}
                    >
                      Request change
                    </Button>
                    {item.status === 'APPROVED' ? (
                      <Button size="sm" variant="outline" onClick={() => onUndo(item)}>
                        <RotateCcw /> Undo
                      </Button>
                    ) : (
                      <Button size="sm" onClick={() => onApprove(item)}>
                        <Check /> Approve
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between border-t bg-slate-50 px-4 py-3">
        <button onClick={onPrevious} className="text-xs font-semibold hover:text-pine-700">
          ← Previous folder
        </button>
        <span className="text-[10px] text-text-muted">
          {index + 1} of {total}
        </span>
        <button onClick={onNext} className="text-xs font-semibold hover:text-pine-700">
          Next folder →
        </button>
      </div>
    </section>
  );
}

function BudgetStatus({ status }: { status: EventBudgetItem['status'] }) {
  const style =
    status === 'APPROVED'
      ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
      : status === 'CHANGE_REQUESTED'
        ? 'border-red-300 bg-red-50 text-red-700'
        : 'border-amber-300 bg-amber-50 text-amber-800';
  return (
    <span
      className={`inline-flex rounded-md border px-2 py-0.5 text-[9px] font-bold uppercase ${style}`}
    >
      {status.replace(/_/g, ' ')}
    </span>
  );
}

function ViewTab({
  active,
  icon,
  label,
  onClick,
}: {
  active: boolean;
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-2 border-b-2 pb-3 text-xs font-semibold ${active ? 'border-pine-800 text-pine-800' : 'border-transparent text-text-muted'}`}
    >
      <span className="[&_svg]:size-4">{icon}</span>
      {label}
    </button>
  );
}
