import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  CornerDownRight,
  MessageSquare,
  MessagesSquare,
  Plus,
  Reply,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { apiErrorMessage } from '@/utils/api-error';
import { Button, EmptyBlock, LoadingBlock, Modal, inputClass } from '@/components/common/kit';
import { initials } from './TasksTab';
import {
  useComments,
  useCreateThread,
  useDeleteComment,
  useDeleteThread,
  usePostComment,
  useThreads,
  useUserNames,
  type Thread,
  type ThreadComment,
} from './workspace-api';

const ago = (iso: string) => {
  const diff = (Date.now() - new Date(iso).getTime()) / 60_000;
  if (diff < 1) return 'just now';
  if (diff < 60) return `${Math.floor(diff)}m ago`;
  if (diff < 24 * 60) return `${Math.floor(diff / 60)}h ago`;
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

export function ThreadsTab({ sessionId, meId }: { sessionId: string; meId: string | undefined }) {
  const threads = useThreads(sessionId);
  const [selected, setSelected] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const list = threads.data ?? [];
  const names = useUserNames(list.map((t) => t.createdBy));
  const current = list.find((t) => t.id === selected) ?? list[0] ?? null;

  if (threads.isLoading) return <LoadingBlock label="Loading threads…" />;

  return (
    <div className="grid min-h-[520px] grid-cols-[320px_1fr] overflow-hidden rounded-lg border border-[#EDF2F7] bg-white">
      {/* Thread list */}
      <aside className="flex flex-col border-r border-[#EDF2F7]">
        <div className="flex items-center justify-between border-b border-[#EDF2F7] px-4 py-3">
          <span className="text-[13px] font-bold text-text-primary">Threads ({list.length})</span>
          <Button size="sm" onClick={() => setCreating(true)}>
            <Plus size={13} /> New thread
          </Button>
        </div>
        {list.length === 0 ? (
          <p className="px-4 py-6 text-[12px] text-text-muted">
            No discussion yet. Start one for questions, updates or issues of this session.
          </p>
        ) : (
          <ul className="flex-1 overflow-y-auto">
            {list.map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  onClick={() => setSelected(t.id)}
                  className={cn(
                    'flex w-full flex-col gap-1 border-b border-l-[3px] border-[#F1F5F4] px-4 py-3 text-left hover:bg-[#F7FAFA]',
                    current?.id === t.id
                      ? 'border-l-[#103633] bg-[#EEF5F4]'
                      : 'border-l-transparent',
                  )}
                >
                  <span className="line-clamp-2 text-[13px] font-semibold text-text-primary">
                    {t.title}
                  </span>
                  <span className="flex items-center gap-2 text-[11px] text-text-muted">
                    <span className="truncate">{names.get(t.createdBy ?? '') ?? '…'}</span>·
                    <span className="flex items-center gap-0.5">
                      <MessageSquare size={11} /> {t.commentCount}
                    </span>
                    · <span>{ago(t.lastActivityAt)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </aside>

      {/* Thread */}
      {current ? (
        <ThreadView
          key={current.id}
          sessionId={sessionId}
          thread={current}
          author={names.get(current.createdBy ?? '')}
          meId={meId}
        />
      ) : (
        <EmptyBlock
          title="Session Discussion"
          hint="Create a thread; everyone following this session can comment and reply."
          action={
            <Button size="sm" onClick={() => setCreating(true)}>
              <Plus size={13} /> New thread
            </Button>
          }
        />
      )}

      {creating && (
        <NewThreadModal
          sessionId={sessionId}
          onClose={() => setCreating(false)}
          onCreated={(t) => {
            setSelected(t.id);
            setCreating(false);
          }}
        />
      )}
    </div>
  );
}

function ThreadView({
  sessionId,
  thread,
  author,
  meId,
}: {
  sessionId: string;
  thread: Thread;
  author: string | undefined;
  meId: string | undefined;
}) {
  const comments = useComments(thread.id);
  const post = usePostComment(sessionId, thread.id);
  const removeThread = useDeleteThread(sessionId);
  const all = comments.data ?? [];
  const names = useUserNames(all.map((c) => c.authorId));
  const [text, setText] = useState('');
  // the comment being answered (any level) and the conversation it belongs to
  const [replyTo, setReplyTo] = useState<ThreadComment | null>(null);

  const { tops, repliesOf, byId } = useMemo(() => {
    const repliesOf = new Map<string, ThreadComment[]>();
    for (const c of all)
      if (c.parentId) repliesOf.set(c.parentId, [...(repliesOf.get(c.parentId) ?? []), c]);
    return {
      tops: all.filter((c) => !c.parentId),
      repliesOf,
      byId: new Map(all.map((c) => [c.id, c])),
    };
  }, [all]);

  const send = (body: string, to: ThreadComment | null, done: () => void) =>
    post.mutate(
      { body, replyToId: to?.id ?? null },
      { onSuccess: done, onError: (e) => toast.error(apiErrorMessage(e)) },
    );

  return (
    <section className="flex min-w-0 flex-col">
      <header className="flex items-start justify-between gap-3 border-b border-[#EDF2F7] px-6 py-4">
        <div className="min-w-0">
          <h3 className="text-[17px] font-bold text-text-primary">{thread.title}</h3>
          <p className="text-[12px] text-text-muted">
            Started by <b className="text-text-secondary">{author ?? '…'}</b> ·{' '}
            {ago(thread.createdAt)} · {thread.commentCount} comment
            {thread.commentCount === 1 ? '' : 's'}
          </p>
          {thread.body && (
            <p className="mt-2 text-[13px] whitespace-pre-wrap text-text-secondary">
              {thread.body}
            </p>
          )}
        </div>
        {thread.createdBy === meId && (
          <Button
            size="sm"
            variant="ghost"
            title="Delete thread"
            onClick={() => {
              if (window.confirm('Delete this thread and all its comments?'))
                removeThread.mutate(thread.id);
            }}
          >
            <Trash2 size={13} />
          </Button>
        )}
      </header>

      <div className="flex-1 overflow-y-auto px-6 py-4">
        {comments.isLoading ? (
          <LoadingBlock label="Loading comments…" />
        ) : tops.length === 0 ? (
          <p className="flex items-center gap-2 py-8 text-[13px] text-text-muted">
            <MessagesSquare size={16} /> No comment yet. Be the first to reply.
          </p>
        ) : (
          <ul className="flex flex-col gap-4">
            {tops.map((c) => {
              const replies = repliesOf.get(c.id) ?? [];
              const answering = replyTo && (replyTo.id === c.id || replyTo.parentId === c.id);
              return (
                <li key={c.id}>
                  <CommentBubble
                    comment={c}
                    name={names.get(c.authorId ?? '')}
                    meId={meId}
                    sessionId={sessionId}
                    onReply={() => setReplyTo(c)}
                  />
                  {(replies.length > 0 || answering) && (
                    // one level only: a reply to a reply sits next to it, with "replying to"
                    <ul className="mt-2 ml-11 flex flex-col gap-2 border-l-2 border-[#E2E8F0] pl-4">
                      {replies.map((r) => {
                        const target =
                          r.replyToId && r.replyToId !== c.id ? byId.get(r.replyToId) : null;
                        return (
                          <li key={r.id}>
                            <CommentBubble
                              comment={r}
                              name={names.get(r.authorId ?? '')}
                              replyingTo={
                                target ? (names.get(target.authorId ?? '') ?? '…') : undefined
                              }
                              meId={meId}
                              sessionId={sessionId}
                              small
                              onReply={() => setReplyTo(r)}
                            />
                          </li>
                        );
                      })}
                      {answering && (
                        <li>
                          <Composer
                            autoFocus
                            busy={post.isPending}
                            placeholder={`Reply to ${names.get(replyTo!.authorId ?? '') ?? '…'}`}
                            onCancel={() => setReplyTo(null)}
                            onSend={(body, clear) =>
                              send(body, replyTo, () => {
                                clear();
                                setReplyTo(null);
                              })
                            }
                          />
                        </li>
                      )}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <footer className="border-t border-[#EDF2F7] bg-[#FAFCFC] px-6 py-3">
        <Composer
          value={text}
          onChange={setText}
          busy={post.isPending && !replyTo}
          placeholder="Write a comment…"
          onSend={(body, clear) => send(body, null, clear)}
        />
      </footer>
    </section>
  );
}

function CommentBubble({
  comment,
  name,
  replyingTo,
  meId,
  sessionId,
  small,
  onReply,
}: {
  comment: ThreadComment;
  name: string | undefined;
  replyingTo?: string;
  meId: string | undefined;
  sessionId: string;
  small?: boolean;
  onReply: () => void;
}) {
  const remove = useDeleteComment(sessionId, comment.threadId);
  const mine = comment.authorId === meId;
  return (
    <div className="group flex gap-3">
      <span
        className={cn(
          'flex shrink-0 items-center justify-center rounded-full font-bold text-white',
          small ? 'size-7 text-[10px]' : 'size-8 text-[11px]',
          mine ? 'bg-[#2C7A7B]' : 'bg-[#103633]',
        )}
      >
        {name ? initials(name) : '…'}
      </span>
      <div className="min-w-0 flex-1">
        <div className="rounded-lg bg-[#F4F7F7] px-3.5 py-2.5">
          <p className="flex flex-wrap items-center gap-x-2 text-[12px]">
            <b className="text-text-primary">{name ?? '…'}</b>
            {replyingTo && (
              <span className="flex items-center gap-0.5 text-text-muted">
                <CornerDownRight size={11} /> replying to{' '}
                <b className="font-semibold text-text-secondary">{replyingTo}</b>
              </span>
            )}
            <span className="text-text-muted">{ago(comment.createdAt)}</span>
          </p>
          <p className="mt-1 text-[13px] whitespace-pre-wrap text-text-primary">{comment.body}</p>
        </div>
        <div className="mt-1 flex items-center gap-3 pl-1 text-[11px] font-semibold text-text-muted">
          <button
            type="button"
            onClick={onReply}
            className="flex items-center gap-1 hover:text-[#103633]"
          >
            <Reply size={12} /> Reply
          </button>
          {mine && (
            <button
              type="button"
              onClick={() => window.confirm('Delete this comment?') && remove.mutate(comment.id)}
              className="hidden items-center gap-1 group-hover:flex hover:text-[#C53030]"
            >
              <Trash2 size={11} /> Delete
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function Composer({
  value,
  onChange,
  placeholder,
  busy,
  autoFocus,
  onSend,
  onCancel,
}: {
  value?: string;
  onChange?: (v: string) => void;
  placeholder: string;
  busy?: boolean;
  autoFocus?: boolean;
  onSend: (body: string, clear: () => void) => void;
  onCancel?: () => void;
}) {
  const [own, setOwn] = useState('');
  const text = value ?? own;
  const setText = onChange ?? setOwn;
  const submit = () => text.trim() && onSend(text.trim(), () => setText(''));
  return (
    <div className="flex items-end gap-2">
      <textarea
        autoFocus={autoFocus}
        rows={1}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            submit();
          }
          if (e.key === 'Escape') onCancel?.();
        }}
        placeholder={`${placeholder} (Enter to send, Shift+Enter for a new line)`}
        className={cn(inputClass, 'max-h-32 min-h-[38px] resize-y')}
      />
      {onCancel && (
        <Button variant="ghost" onClick={onCancel} title="Cancel">
          <X size={14} />
        </Button>
      )}
      <Button onClick={submit} disabled={!text.trim() || busy}>
        <Send size={13} /> Send
      </Button>
    </div>
  );
}

function NewThreadModal({
  sessionId,
  onClose,
  onCreated,
}: {
  sessionId: string;
  onClose: () => void;
  onCreated: (t: Thread) => void;
}) {
  const create = useCreateThread(sessionId);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  return (
    <Modal
      title="New thread"
      onClose={onClose}
      width="max-w-lg"
      footer={
        <>
          <span className="flex-1" />
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!title.trim() || create.isPending}
            onClick={() =>
              create.mutate(
                { title: title.trim(), body: body.trim() || undefined },
                { onSuccess: onCreated, onError: (e) => toast.error(apiErrorMessage(e)) },
              )
            }
          >
            Create thread
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4 p-5">
        <label className="flex flex-col gap-1.5">
          <span className="text-[11px] font-bold tracking-wider text-text-muted uppercase">
            Title
          </span>
          <input
            autoFocus
            value={title}
            maxLength={200}
            onChange={(e) => setTitle(e.target.value)}
            className={inputClass}
            placeholder="e.g. Who brings the extra controllers?"
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-[11px] font-bold tracking-wider text-text-muted uppercase">
            Message (optional)
          </span>
          <textarea
            rows={4}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className={cn(inputClass, 'resize-none')}
          />
        </label>
      </div>
    </Modal>
  );
}
