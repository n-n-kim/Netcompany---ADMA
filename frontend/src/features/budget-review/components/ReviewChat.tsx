import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { CheckCircle2, CornerUpLeft, MessageSquare, Send, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { apiErrorMessage } from '@/utils/api-error';
import { formatDateTime } from '@/utils/format';
import type { ReviewComment, ReviewItem } from '@/types/planning';
import { useClubResolution, useComments, usePostComment } from '../api/useReview';
import { useUserNames } from './ReviewUi';

/** Number of messages in the discussion of one change request (for the chat button). */
export function useChatCount(submissionId: string | undefined, reviewItemId: string | undefined) {
  const { data = [] } = useComments(submissionId);
  return reviewItemId ? data.filter((c) => c.reviewItemId === reviewItemId).length : 0;
}

/** Chat icon button with the number of messages. */
export function ChatButton({ count, onClick, className }: { count: number; onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      title="Open the discussion"
      className={cn(
        'inline-flex items-center gap-1 rounded-md border border-[#CBD5E0] bg-white px-2 py-1 text-[11px] font-semibold text-[#103633] hover:border-[#103633] hover:bg-[#EEF5F4]',
        className,
      )}
    >
      <MessageSquare size={12} />
      {count > 0 ? count : 'Chat'}
    </button>
  );
}

/**
 * The discussion about one change request.
 * The REASON is what the Chairman wrote when asking for the change (review_item.comment);
 * the messages under it are the discussion (review_comment). Anyone can answer a given message or write a new one.
 */
export function ReviewChatModal({
  submissionId,
  reviewItem,
  title,
  subtitle,
  canWrite = true,
  onClose,
}: {
  submissionId: string;
  reviewItem: ReviewItem;
  title: string;
  subtitle?: string;
  canWrite?: boolean;
  onClose: () => void;
}) {
  const { data: comments = [] } = useComments(submissionId);
  const users = useUserNames();
  const post = usePostComment();
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<ReviewComment | null>(null);

  const thread = useMemo(() => comments.filter((c) => c.reviewItemId === reviewItem.id), [comments, reviewItem.id]);
  const byId = useMemo(() => new Map(thread.map((c) => [c.id, c])), [thread]);
  const nameOf = (id: string | null) => users.get(id ?? '')?.name ?? 'User';
  const isBoard = (id: string | null) => {
    const role = users.get(id ?? '')?.roleName;
    return role === 'CHAIRMAN' || role === 'FINANCIAL_CONTROLLER';
  };

  const send = () => {
    if (!text.trim()) return;
    post.mutate(
      { submissionId, body: text.trim(), reviewItemId: reviewItem.id, replyToId: replyTo?.id ?? null },
      {
        onSuccess: () => {
          setText('');
          setReplyTo(null);
        },
        onError: (e) => toast.error(apiErrorMessage(e)),
      },
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[2px] p-4" onClick={onClose}>
      <div className="w-full max-w-xl bg-white rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]" onClick={(e) => e.stopPropagation()}>
        <div className="px-5 py-3.5 flex items-start justify-between gap-3 bg-[#FAFCFC] border-b border-[#EDF2F7]">
          <div className="min-w-0">
            <h3 className="text-[15px] font-bold text-[#181c1e] truncate">{title}</h3>
            {subtitle && <p className="text-[12px] text-[#718096] truncate">{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded text-[#718096] hover:text-[#181c1e]">
            <X size={16} />
          </button>
        </div>

        {/* Reason of the change request (not a chat message) */}
        <div className="px-5 py-3 border-b border-[#EDF2F7] bg-[#FFFBEB]">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#B7791F]">Reason for the change request</p>
          <p className="mt-1 text-[13px] text-[#744210] whitespace-pre-wrap">{reviewItem.comment || '—'}</p>
          <p className="mt-1 text-[11px] text-[#B7791F]">
            {nameOf(reviewItem.decidedById)} · {formatDateTime(reviewItem.decidedAt ?? reviewItem.createdAt)}
          </p>
        </div>

        {/* Discussion */}
        <div className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-3 bg-white">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#718096]">Discussion</p>
          {thread.length === 0 && <p className="text-[12px] text-[#A0AEC0]">No message yet. Ask a question or explain your fix below.</p>}
          {thread.map((c) => {
            const parent = c.replyToId ? byId.get(c.replyToId) : undefined;
            const board = isBoard(c.authorId);
            return (
              <div key={c.id} className={cn('group flex flex-col max-w-[85%]', board ? 'self-start' : 'self-end items-end')}>
                <div className={cn('rounded-lg border px-3 py-2', board ? 'bg-[#FFFAF0] border-[#FEEBC8]' : 'bg-[#F0FFF4] border-[#C6F6D5]')}>
                  <p className="text-[11px] font-semibold text-[#4A5568]">
                    {nameOf(c.authorId)} <span className="font-normal text-[#A0AEC0]">· {formatDateTime(c.createdAt)}</span>
                  </p>
                  {parent && (
                    <p className="mt-1 border-l-2 border-[#CBD5E0] pl-2 text-[11px] text-[#718096] line-clamp-2">
                      <span className="font-semibold">{nameOf(parent.authorId)}:</span> {parent.body}
                    </p>
                  )}
                  <p className="mt-0.5 text-[13px] text-[#2D3748] whitespace-pre-wrap">{c.body}</p>
                </div>
                {canWrite && (
                  <button
                    type="button"
                    onClick={() => setReplyTo(c)}
                    className="mt-0.5 flex items-center gap-1 text-[11px] font-semibold text-[#718096] opacity-0 group-hover:opacity-100 hover:text-[#103633]"
                  >
                    <CornerUpLeft size={11} /> Reply
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {canWrite && (
          <div className="border-t border-[#EDF2F7] px-5 py-3 flex flex-col gap-2 bg-[#FAFCFC]">
            {replyTo && (
              <div className="flex items-start justify-between gap-2 rounded-md border-l-2 border-[#103633] bg-white px-3 py-1.5 text-[11px] text-[#4A5568]">
                <span className="line-clamp-2">
                  Replying to <strong>{nameOf(replyTo.authorId)}</strong>: {replyTo.body}
                </span>
                <button type="button" onClick={() => setReplyTo(null)} className="text-[#A0AEC0] hover:text-[#181c1e]" title="Cancel reply">
                  <X size={12} />
                </button>
              </div>
            )}
            <div className="flex items-end gap-2">
              <textarea
                autoFocus
                rows={2}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    send();
                  }
                }}
                placeholder={replyTo ? 'Write your reply…' : 'Ask a question or explain your fix…'}
                className="flex-1 rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-[13px] focus:outline-none focus:border-[#103633] resize-none"
              />
              <button
                type="button"
                disabled={!text.trim() || post.isPending}
                onClick={send}
                className="flex items-center gap-1.5 px-4 h-9 text-[12px] font-bold text-white bg-[#103633] rounded-md hover:bg-[#164844] disabled:bg-[#A0AEC0]"
              >
                <Send size={13} /> Send
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Club side: mark a change request as fixed (green) or open again (yellow).
 * Bookkeeping for the club only; the Chairman still reviews the next round.
 */
export function ResolveToggle({ item, disabled }: { item: ReviewItem; disabled?: boolean }) {
  const set = useClubResolution();
  const resolved = Boolean(item.clubResolvedAt);
  return (
    <button
      type="button"
      disabled={disabled || set.isPending}
      onClick={(e) => {
        e.stopPropagation();
        set.mutate({ id: item.id, resolved: !resolved }, { onError: (err) => toast.error(apiErrorMessage(err)) });
      }}
      title={resolved ? 'Mark as not fixed yet' : 'Mark this request as fixed'}
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-2 py-1 text-[11px] font-semibold disabled:opacity-50',
        resolved ? 'border-[#9AE6B4] bg-[#F0FFF4] text-[#276749] hover:bg-[#C6F6D5]' : 'border-[#CBD5E0] bg-white text-[#4A5568] hover:border-[#2F855A] hover:text-[#276749]',
      )}
    >
      <CheckCircle2 size={12} />
      {resolved ? 'Resolved' : 'Mark as resolved'}
    </button>
  );
}
