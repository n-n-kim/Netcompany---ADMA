import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  ChevronDown,
  Columns3,
  List as ListIcon,
  MapPin,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { apiErrorMessage } from '@/utils/api-error';
import {
  Button,
  ConfirmDialog,
  EmptyBlock,
  LoadingBlock,
  Modal,
  inputClass,
} from '@/components/common/kit';
import type { ClubMember } from '@/types/planning';
import {
  useDeleteMilestone,
  useDeleteTask,
  useMilestones,
  useSaveMilestone,
  useSaveTask,
  useTasks,
  type Milestone,
  type Task,
  type TaskPriority,
  type TaskStatus,
} from './workspace-api';

const STATUS_COLUMNS: Array<{ id: TaskStatus; label: string; dot: string }> = [
  { id: 'TODO', label: 'To do', dot: 'bg-[#A0AEC0]' },
  { id: 'IN_PROGRESS', label: 'In progress', dot: 'bg-[#D69E2E]' },
  { id: 'DONE', label: 'Done', dot: 'bg-[#38A169]' },
];
const PRIORITY_STYLE: Record<TaskPriority, string> = {
  LOW: 'bg-[#EDF2F7] text-[#4A5568]',
  MEDIUM: 'bg-[#FEFCBF] text-[#975A16]',
  HIGH: 'bg-[#FED7D7] text-[#C53030]',
};
type Filter = 'ALL' | 'MINE' | 'PENDING' | 'DONE';

const hhmm = (t: string | null) => (t ? t.slice(0, 5) : null);
export const initials = (name: string) =>
  name
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

/** Progress of a milestone from its tasks. */
function milestoneState(tasks: Task[]): { label: string; className: string; bar: string } {
  const done = tasks.filter((t) => t.status === 'DONE').length;
  if (!tasks.length)
    return { label: 'No tasks', className: 'bg-[#EDF2F7] text-[#718096]', bar: 'bg-[#CBD5E0]' };
  if (done === tasks.length)
    return { label: 'Completed', className: 'bg-[#E6F4EA] text-[#276749]', bar: 'bg-[#103633]' };
  if (done > 0 || tasks.some((t) => t.status === 'IN_PROGRESS'))
    return { label: 'In progress', className: 'bg-[#FEFCBF] text-[#975A16]', bar: 'bg-[#D69E2E]' };
  return { label: 'Not started', className: 'bg-[#EDF2F7] text-[#4A5568]', bar: 'bg-[#CBD5E0]' };
}

export function TasksTab({
  sessionId,
  members,
  teamIds,
  canEdit,
  meId,
}: {
  sessionId: string;
  /** club members, for the names */
  members: ClubMember[];
  /** people added to the event: the only ones a task can be assigned to */
  teamIds: string[];
  canEdit: boolean;
  meId: string | undefined;
}) {
  const team = useMemo(() => members.filter((m) => teamIds.includes(m.id)), [members, teamIds]);
  const milestones = useMilestones(sessionId);
  const tasks = useTasks(sessionId);
  const saveTask = useSaveTask(sessionId);

  const [view, setView] = useState<'list' | 'kanban'>('list');
  const [filter, setFilter] = useState<Filter>('ALL');
  const [assignee, setAssignee] = useState('');
  const [openIds, setOpenIds] = useState<Set<string> | null>(null);
  const [editTask, setEditTask] = useState<Partial<Task> | null>(null);
  const [editMilestone, setEditMilestone] = useState<Partial<Milestone> | null>(null);

  const nameOf = useMemo(() => new Map(members.map((m) => [m.id, m.name])), [members]);
  const all = tasks.data ?? [];
  const counts = {
    ALL: all.length,
    MINE: all.filter((t) => meId && t.assigneeIds.includes(meId)).length,
    PENDING: all.filter((t) => t.status !== 'DONE').length,
    DONE: all.filter((t) => t.status === 'DONE').length,
  };
  const shown = all.filter(
    (t) =>
      (filter === 'ALL' ||
        (filter === 'MINE' && meId && t.assigneeIds.includes(meId)) ||
        (filter === 'PENDING' && t.status !== 'DONE') ||
        (filter === 'DONE' && t.status === 'DONE')) &&
      (!assignee || t.assigneeIds.includes(assignee)),
  );
  const filtered = filter !== 'ALL' || Boolean(assignee);

  if (milestones.isLoading || tasks.isLoading) return <LoadingBlock label="Loading tasks…" />;
  const list = milestones.data ?? [];
  // open the first unfinished milestone by default
  const firstOpen = list.find((m) =>
    all.some((t) => t.milestoneId === m.id && t.status !== 'DONE'),
  )?.id;
  const open = openIds ?? new Set(firstOpen ? [firstOpen] : []);
  const toggle = (id: string) => {
    const next = new Set(open);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setOpenIds(next);
  };

  const patch = (task: Task, change: Partial<Task>) =>
    saveTask.mutate(
      { id: task.id, ...change },
      { onError: (e) => toast.error(apiErrorMessage(e)) },
    );

  return (
    <div className="flex flex-col gap-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[#EDF2F7] bg-white p-3">
        {(
          [
            ['ALL', 'All tasks'],
            ['MINE', 'My assigned tasks'],
            ['PENDING', 'Pending'],
            ['DONE', 'Completed'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setFilter(id)}
            className={cn(
              'rounded px-3 py-1.5 text-[11px] font-bold tracking-wider uppercase',
              filter === id
                ? 'bg-[#103633] text-white'
                : 'bg-[#EDF2F7] text-[#4A5568] hover:bg-[#E2E8F0]',
            )}
          >
            {label} ({counts[id]})
          </button>
        ))}
        <span className="flex-1" />
        <select
          value={assignee}
          onChange={(e) => setAssignee(e.target.value)}
          className="h-8 rounded-md border border-[#E2E8F0] bg-[#F7FAFA] px-2 text-[12px] focus:border-[#103633] focus:outline-none"
        >
          <option value="">Filter by assignee</option>
          {team.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
        <div className="flex rounded-md border border-[#E2E8F0] p-0.5">
          {(
            [
              ['list', <ListIcon size={13} />, 'List'],
              ['kanban', <Columns3 size={13} />, 'Kanban'],
            ] as const
          ).map(([id, icon, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setView(id)}
              className={cn(
                'flex items-center gap-1 rounded px-2.5 py-1 text-[12px] font-semibold',
                view === id
                  ? 'bg-[#103633] text-white'
                  : 'text-text-secondary hover:text-[#103633]',
              )}
            >
              {icon} {label}
            </button>
          ))}
        </div>
        {canEdit && (
          <>
            <Button size="sm" variant="outline" onClick={() => setEditMilestone({})}>
              <Plus size={13} /> Milestone
            </Button>
            <Button
              size="sm"
              disabled={!list.length}
              title={list.length ? undefined : 'Add a milestone first'}
              onClick={() =>
                setEditTask({
                  milestoneId: list[0]?.id,
                  priority: 'MEDIUM',
                  status: 'TODO',
                  assigneeIds: [],
                })
              }
            >
              <Plus size={13} /> New Task
            </Button>
          </>
        )}
      </div>

      {!list.length ? (
        <div className="rounded-lg border border-[#EDF2F7] bg-white">
          <EmptyBlock
            title="No milestones yet"
            hint={
              canEdit
                ? 'Split the session into milestones (setup, check-in, …) and add tasks to each.'
                : 'The club has not planned any task for this session.'
            }
            action={
              canEdit ? (
                <Button size="sm" onClick={() => setEditMilestone({})}>
                  <Plus size={13} /> Add milestone
                </Button>
              ) : undefined
            }
          />
        </div>
      ) : view === 'list' ? (
        <div className="flex flex-col gap-3">
          {list.map((m, index) => {
            const own = all.filter((t) => t.milestoneId === m.id);
            const visible = shown.filter((t) => t.milestoneId === m.id);
            if (filtered && !visible.length) return null;
            const state = milestoneState(own);
            const done = own.filter((t) => t.status === 'DONE').length;
            const isOpen = open.has(m.id) || filtered;
            return (
              <div
                key={m.id}
                className={cn(
                  'rounded-lg border border-[#EDF2F7]',
                  state.label === 'In progress' ? 'bg-[#FFFEF5]' : 'bg-[#F4F7F7]',
                )}
              >
                <div className="flex items-center gap-3 px-4 py-3.5">
                  <button
                    type="button"
                    onClick={() => toggle(m.id)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <ChevronDown
                      size={16}
                      className={cn(
                        'shrink-0 text-text-muted transition-transform',
                        !isOpen && '-rotate-90',
                      )}
                    />
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-[15px] font-bold text-text-primary">
                          Milestone {index + 1}: {m.title}
                        </span>
                        <span
                          className={cn(
                            'rounded px-1.5 py-0.5 text-[10px] font-bold tracking-wider uppercase',
                            state.className,
                          )}
                        >
                          {state.label}
                        </span>
                      </span>
                      <span className="mt-0.5 flex items-center gap-1 text-[12px] text-text-muted">
                        Deadline: {hhmm(m.deadlineTime) ?? '—'}
                        {m.location && (
                          <>
                            {' '}
                            • <MapPin size={11} /> {m.location}
                          </>
                        )}
                      </span>
                    </span>
                  </button>
                  <span className="font-mono text-[12px] text-text-secondary">
                    {done}/{own.length} Task{own.length === 1 ? '' : 's'}
                  </span>
                  <span className="h-1.5 w-16 overflow-hidden rounded-full bg-[#E2E8F0]">
                    <span
                      className={cn('block h-full rounded-full', state.bar)}
                      style={{ width: `${own.length ? (done / own.length) * 100 : 0}%` }}
                    />
                  </span>
                  {canEdit && (
                    <RowMenu
                      items={[
                        {
                          label: 'Add task',
                          icon: <Plus size={13} />,
                          onClick: () =>
                            setEditTask({
                              milestoneId: m.id,
                              priority: 'MEDIUM',
                              status: 'TODO',
                              assigneeIds: [],
                            }),
                        },
                        {
                          label: 'Edit milestone',
                          icon: <Pencil size={13} />,
                          onClick: () => setEditMilestone(m),
                        },
                        {
                          label: 'Delete milestone',
                          icon: <Trash2 size={13} />,
                          danger: true,
                          onClick: () => setEditMilestone({ ...m, __delete: true } as never),
                        },
                      ]}
                    />
                  )}
                </div>
                {isOpen && (
                  <div className="rounded-b-lg border-t border-[#EDF2F7] bg-white">
                    {visible.length === 0 ? (
                      <p className="px-12 py-4 text-[12px] text-text-muted">
                        No task in this milestone yet.
                      </p>
                    ) : (
                      visible.map((t) => (
                        <TaskRow
                          key={t.id}
                          task={t}
                          nameOf={nameOf}
                          canEdit={canEdit}
                          onToggle={() =>
                            patch(t, { status: t.status === 'DONE' ? 'TODO' : 'DONE' })
                          }
                          onEdit={() => setEditTask(t)}
                        />
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <Kanban
          tasks={shown}
          milestones={list}
          nameOf={nameOf}
          canEdit={canEdit}
          onMove={(t, status) => t.status !== status && patch(t, { status })}
          onEdit={(t) => setEditTask(t)}
        />
      )}

      {editTask && (
        <TaskModal
          sessionId={sessionId}
          task={editTask}
          milestones={list}
          members={team}
          onClose={() => setEditTask(null)}
        />
      )}
      {editMilestone && (
        <MilestoneModal
          sessionId={sessionId}
          milestone={editMilestone}
          onClose={() => setEditMilestone(null)}
        />
      )}
    </div>
  );
}

// ─── pieces ──────────────────────────────────────────────────────────────────

export function Avatars({
  ids,
  nameOf,
  max = 3,
}: {
  ids: string[];
  nameOf: Map<string, string>;
  max?: number;
}) {
  if (!ids.length) return <span className="text-[12px] text-text-muted">Unassigned</span>;
  return (
    <span className="flex items-center">
      {ids.slice(0, max).map((id, i) => {
        const name = nameOf.get(id) ?? '';
        return (
          <span
            key={id}
            title={name}
            className={cn(
              'flex size-7 items-center justify-center rounded-full border-2 border-white bg-[#103633] text-[10px] font-bold text-white',
              i > 0 && '-ml-2',
            )}
          >
            {name ? initials(name) : '…'}
          </span>
        );
      })}
      {ids.length > max && (
        <span className="-ml-2 flex size-7 items-center justify-center rounded-full border-2 border-white bg-[#CBD5E0] text-[10px] font-bold text-text-secondary">
          +{ids.length - max}
        </span>
      )}
    </span>
  );
}

function AssigneeChips({ ids, nameOf }: { ids: string[]; nameOf: Map<string, string> }) {
  if (!ids.length) return <span className="text-[12px] text-text-muted">Unassigned</span>;
  if (ids.length > 2) return <Avatars ids={ids} nameOf={nameOf} />;
  return (
    <span className="flex flex-wrap justify-end gap-1.5">
      {ids.map((id) => {
        const name = nameOf.get(id) ?? '…';
        return (
          <span
            key={id}
            className="flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-[#F7FAFA] py-1 pr-2.5 pl-1 text-[12px] text-text-primary"
          >
            <span className="flex size-5 items-center justify-center rounded-full bg-[#E6EEF5] text-[9px] font-bold text-[#2B6CB0]">
              {initials(name)}
            </span>
            {name}
          </span>
        );
      })}
    </span>
  );
}

function TaskRow({
  task,
  nameOf,
  canEdit,
  onToggle,
  onEdit,
}: {
  task: Task;
  nameOf: Map<string, string>;
  canEdit: boolean;
  onToggle: () => void;
  onEdit: () => void;
}) {
  const done = task.status === 'DONE';
  return (
    <div className="flex items-center gap-3 border-b border-[#F1F5F4] py-3 pr-4 pl-12 last:border-b-0 hover:bg-[#FAFCFC]">
      <input
        type="checkbox"
        checked={done}
        disabled={!canEdit}
        onChange={onToggle}
        className="size-4 shrink-0 cursor-pointer accent-[#2B6CB0] disabled:cursor-default"
      />
      <button
        type="button"
        onClick={onEdit}
        disabled={!canEdit}
        className="min-w-0 flex-1 text-left"
      >
        <p className={cn('text-[13px] text-text-primary', done && 'text-text-muted line-through')}>
          {task.title}
        </p>
        {task.description && (
          <p className="truncate text-[12px] text-text-muted">{task.description}</p>
        )}
      </button>
      {task.status === 'IN_PROGRESS' && (
        <span className="rounded bg-[#FEFCBF] px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-[#975A16] uppercase">
          In progress
        </span>
      )}
      <span
        className={cn(
          'rounded px-1.5 py-0.5 text-[10px] font-bold tracking-wider',
          PRIORITY_STYLE[task.priority],
        )}
      >
        {task.priority}
      </span>
      <AssigneeChips ids={task.assigneeIds} nameOf={nameOf} />
    </div>
  );
}

function Kanban({
  tasks,
  milestones,
  nameOf,
  canEdit,
  onMove,
  onEdit,
}: {
  tasks: Task[];
  milestones: Milestone[];
  nameOf: Map<string, string>;
  canEdit: boolean;
  onMove: (t: Task, status: TaskStatus) => void;
  onEdit: (t: Task) => void;
}) {
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<TaskStatus | null>(null);
  const milestoneNo = new Map(milestones.map((m, i) => [m.id, `M${i + 1} · ${m.title}`]));
  return (
    <div className="grid grid-cols-3 gap-3">
      {STATUS_COLUMNS.map((col) => {
        const list = tasks.filter((t) => t.status === col.id);
        return (
          <div
            key={col.id}
            onDragOver={(e) => {
              if (!canEdit) return;
              e.preventDefault();
              setOver(col.id);
            }}
            onDragLeave={() => setOver(null)}
            onDrop={() => {
              const t = tasks.find((x) => x.id === dragId);
              if (t) onMove(t, col.id);
              setDragId(null);
              setOver(null);
            }}
            className={cn(
              'flex min-h-[320px] flex-col gap-2 rounded-lg border border-[#EDF2F7] bg-[#F4F7F7] p-3 transition-colors',
              over === col.id && 'border-[#103633] bg-[#EEF5F4]',
            )}
          >
            <div className="mb-1 flex items-center justify-between">
              <span className="flex items-center gap-2 text-[12px] font-bold tracking-wider text-text-primary uppercase">
                <span className={cn('size-2 rounded-full', col.dot)} /> {col.label}
              </span>
              <span className="rounded-full bg-white px-2 text-[11px] font-semibold text-text-muted">
                {list.length}
              </span>
            </div>
            {list.map((t) => (
              <div
                key={t.id}
                draggable={canEdit}
                onDragStart={() => setDragId(t.id)}
                onClick={() => canEdit && onEdit(t)}
                className={cn(
                  'rounded-md border border-[#E2E8F0] bg-white p-3 shadow-sm',
                  canEdit && 'cursor-grab hover:border-[#103633] active:cursor-grabbing',
                  dragId === t.id && 'opacity-50',
                )}
              >
                <p className="truncate text-[10px] font-semibold tracking-wide text-[#2C7A7B] uppercase">
                  {milestoneNo.get(t.milestoneId)}
                </p>
                <p
                  className={cn(
                    'mt-1 text-[13px] font-medium text-text-primary',
                    t.status === 'DONE' && 'text-text-muted line-through',
                  )}
                >
                  {t.title}
                </p>
                {t.description && (
                  <p className="mt-0.5 line-clamp-2 text-[11px] text-text-muted">{t.description}</p>
                )}
                <div className="mt-2.5 flex items-center justify-between">
                  <span
                    className={cn(
                      'rounded px-1.5 py-0.5 text-[10px] font-bold tracking-wider',
                      PRIORITY_STYLE[t.priority],
                    )}
                  >
                    {t.priority}
                  </span>
                  <Avatars ids={t.assigneeIds} nameOf={nameOf} />
                </div>
              </div>
            ))}
            {!list.length && (
              <p className="py-6 text-center text-[12px] text-text-muted">
                {canEdit ? 'Drop tasks here' : 'Nothing here'}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}

function RowMenu({
  items,
}: {
  items: Array<{ label: string; icon: React.ReactNode; onClick: () => void; danger?: boolean }>;
}) {
  const [open, setOpen] = useState(false);
  return (
    <span className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="rounded p-1 text-text-muted hover:bg-white hover:text-text-primary"
      >
        <MoreHorizontal size={16} />
      </button>
      {open && (
        <>
          <span className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <span className="absolute top-full right-0 z-20 mt-1 flex w-44 flex-col rounded-md border border-[#E2E8F0] bg-white py-1 shadow-lg">
            {items.map((it) => (
              <button
                key={it.label}
                type="button"
                onClick={() => {
                  setOpen(false);
                  it.onClick();
                }}
                className={cn(
                  'flex items-center gap-2 px-3 py-1.5 text-left text-[12px] hover:bg-[#F7FAFA]',
                  it.danger ? 'text-[#C53030]' : 'text-text-primary',
                )}
              >
                {it.icon} {it.label}
              </button>
            ))}
          </span>
        </>
      )}
    </span>
  );
}

// ─── modals ──────────────────────────────────────────────────────────────────

function Label({ children }: { children: React.ReactNode }) {
  return (
    <span className="text-[11px] font-bold tracking-wider text-text-muted uppercase">
      {children}
    </span>
  );
}

function TaskModal({
  sessionId,
  task,
  milestones,
  members,
  onClose,
}: {
  sessionId: string;
  task: Partial<Task>;
  milestones: Milestone[];
  members: ClubMember[];
  onClose: () => void;
}) {
  const save = useSaveTask(sessionId);
  const remove = useDeleteTask(sessionId);
  const [form, setForm] = useState({
    milestoneId: task.milestoneId ?? milestones[0]?.id ?? '',
    title: task.title ?? '',
    description: task.description ?? '',
    priority: task.priority ?? ('MEDIUM' as TaskPriority),
    status: task.status ?? ('TODO' as TaskStatus),
    assigneeIds: task.assigneeIds ?? [],
  });
  const [confirmDelete, setConfirmDelete] = useState(false);
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  const submit = () =>
    save.mutate(
      { id: task.id, ...form, description: form.description.trim() || null },
      {
        onSuccess: () => {
          toast.success(task.id ? 'Task updated' : 'Task added');
          onClose();
        },
        onError: (e) => toast.error(apiErrorMessage(e)),
      },
    );

  if (confirmDelete && task.id)
    return (
      <ConfirmDialog
        title="Delete task"
        message={<>Delete “{task.title}”? This cannot be undone.</>}
        confirmLabel="Delete"
        danger
        busy={remove.isPending}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() =>
          remove.mutate(task.id!, {
            onSuccess: onClose,
            onError: (e) => toast.error(apiErrorMessage(e)),
          })
        }
      />
    );

  return (
    <Modal
      title={task.id ? 'Edit task' : 'New task'}
      onClose={onClose}
      width="max-w-lg"
      footer={
        <>
          {task.id && (
            <Button variant="danger" onClick={() => setConfirmDelete(true)}>
              <Trash2 size={13} /> Delete
            </Button>
          )}
          <span className="flex-1" />
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!form.title.trim() || !form.milestoneId || save.isPending}
            onClick={submit}
          >
            {task.id ? 'Save' : 'Add task'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4 p-5">
        <label className="flex flex-col gap-1.5">
          <Label>Milestone</Label>
          <select
            value={form.milestoneId}
            onChange={(e) => set('milestoneId', e.target.value)}
            className={inputClass}
          >
            {milestones.map((m, i) => (
              <option key={m.id} value={m.id}>
                Milestone {i + 1}: {m.title}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5">
          <Label>Title</Label>
          <input
            autoFocus
            value={form.title}
            maxLength={200}
            onChange={(e) => set('title', e.target.value)}
            className={inputClass}
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <Label>Description</Label>
          <textarea
            rows={2}
            value={form.description}
            onChange={(e) => set('description', e.target.value)}
            className={cn(inputClass, 'resize-none')}
          />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1.5">
            <Label>Priority</Label>
            <select
              value={form.priority}
              onChange={(e) => set('priority', e.target.value as TaskPriority)}
              className={inputClass}
            >
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <Label>Status</Label>
            <select
              value={form.status}
              onChange={(e) => set('status', e.target.value as TaskStatus)}
              className={inputClass}
            >
              {STATUS_COLUMNS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label>Assignees ({form.assigneeIds.length})</Label>
          <div className="flex max-h-44 flex-col overflow-y-auto rounded-md border border-[#E2E8F0]">
            {members.length === 0 && (
              <p className="px-3 py-2 text-[12px] text-text-muted">Nobody is added to this event yet: add people in Event Info › Contributors first.</p>
            )}
            {members.map((m) => {
              const checked = form.assigneeIds.includes(m.id);
              return (
                <label
                  key={m.id}
                  className={cn(
                    'flex cursor-pointer items-center gap-2.5 px-3 py-2 text-[13px] hover:bg-[#F7FAFA]',
                    checked && 'bg-[#EEF5F4]',
                  )}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      set(
                        'assigneeIds',
                        checked
                          ? form.assigneeIds.filter((x) => x !== m.id)
                          : [...form.assigneeIds, m.id],
                      )
                    }
                    className="accent-[#103633]"
                  />
                  <span className="flex size-6 items-center justify-center rounded-full bg-[#103633] text-[9px] font-bold text-white">
                    {initials(m.name)}
                  </span>
                  <span className="flex-1 text-text-primary">{m.name}</span>
                  <span className="text-[11px] text-text-muted">
                    {m.roleName === 'CLUB_OWNER' ? 'Owner' : 'Contributor'}
                  </span>
                </label>
              );
            })}
          </div>
        </div>
      </div>
    </Modal>
  );
}

function MilestoneModal({
  sessionId,
  milestone,
  onClose,
}: {
  sessionId: string;
  milestone: Partial<Milestone> & { __delete?: boolean };
  onClose: () => void;
}) {
  const save = useSaveMilestone(sessionId);
  const remove = useDeleteMilestone(sessionId);
  const [form, setForm] = useState({
    title: milestone.title ?? '',
    deadlineTime: milestone.deadlineTime?.slice(0, 5) ?? '',
    location: milestone.location ?? '',
  });

  if (milestone.__delete && milestone.id)
    return (
      <ConfirmDialog
        title="Delete milestone"
        message={<>Delete “{milestone.title}” and all its tasks? This cannot be undone.</>}
        confirmLabel="Delete"
        danger
        busy={remove.isPending}
        onCancel={onClose}
        onConfirm={() =>
          remove.mutate(milestone.id!, {
            onSuccess: onClose,
            onError: (e) => toast.error(apiErrorMessage(e)),
          })
        }
      />
    );

  return (
    <Modal
      title={milestone.id ? 'Edit milestone' : 'New milestone'}
      onClose={onClose}
      footer={
        <>
          <span className="flex-1" />
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!form.title.trim() || save.isPending}
            onClick={() =>
              save.mutate(
                {
                  id: milestone.id,
                  title: form.title.trim(),
                  deadlineTime: form.deadlineTime || null,
                  location: form.location.trim() || null,
                },
                { onSuccess: onClose, onError: (e) => toast.error(apiErrorMessage(e)) },
              )
            }
          >
            {milestone.id ? 'Save' : 'Add milestone'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4 p-5">
        <label className="flex flex-col gap-1.5">
          <Label>Title</Label>
          <input
            autoFocus
            value={form.title}
            maxLength={200}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className={inputClass}
            placeholder="e.g. Court setup & AV check"
          />
        </label>
        <div className="grid grid-cols-[140px_1fr] gap-3">
          <label className="flex flex-col gap-1.5">
            <Label>Deadline</Label>
            <input
              type="time"
              value={form.deadlineTime}
              onChange={(e) => setForm({ ...form, deadlineTime: e.target.value })}
              className={inputClass}
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <Label>Location</Label>
            <input
              value={form.location}
              maxLength={200}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              className={inputClass}
              placeholder="Where it happens"
            />
          </label>
        </div>
      </div>
    </Modal>
  );
}
