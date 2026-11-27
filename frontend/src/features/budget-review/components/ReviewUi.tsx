import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { CornerDownRight, Send } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Pill, type PillTone } from '@/components/common/kit';
import { formatDateTime } from '@/utils/format';
import { apiErrorMessage } from '@/utils/api-error';
import {
  FIELD_LABELS, recordFieldOf,
  type BudgetPlanStatus,
  type ChangeKind,
  type PlanSnapshot,
  type ReviewComment,
  type ReviewDecision,
  type ReviewItem,
  type SubmissionStatus,
  type SubmitType,
} from '@/types/planning';
import { useComments, usePostComment, useUsers } from '../api/useReview';

// ─── pills ───────────────────────────────────────────────────────────────────

const SUBMISSION: Record<SubmissionStatus | 'NOT_SUBMITTED', [string, PillTone]> = {
  NOT_SUBMITTED: ['Not submitted', 'gray'],
  PENDING: ['Pending review', 'amber'],
  IN_REVIEW: ['In review', 'blue'],
  CHANGES_REQUESTED: ['Changes requested', 'red'],
  APPROVED: ['Approved', 'green'],
  REJECTED: ['Rejected', 'dark'],
  WITHDRAWN: ['Withdrawn', 'gray'],
};
export function SubmissionStatusPill({ status }: { status: SubmissionStatus | 'NOT_SUBMITTED' }) {
  const [label, tone] = SUBMISSION[status];
  return <Pill tone={tone}>{label}</Pill>;
}

const TYPE: Record<SubmitType, [string, PillTone]> = {
  ORIGIN: ['Original', 'gray'],
  RESUBMIT: ['Resubmission', 'blue'],
  ADDITION: ['Adjustment', 'purple'],
};
export function SubmitTypePill({ type }: { type: SubmitType }) {
  const [label, tone] = TYPE[type];
  return <Pill tone={tone}>{label}</Pill>;
}

const DECISION: Record<ReviewDecision, [string, PillTone]> = {
  PENDING: ['Pending', 'amber'],
  APPROVED: ['Approved', 'green'],
  CHANGE_REQUESTED: ['Change requested', 'red'],
  REJECTED: ['Rejected', 'dark'],
};
export function DecisionPill({ decision }: { decision: ReviewDecision }) {
  const [label, tone] = DECISION[decision];
  return <Pill tone={tone}>{label}</Pill>;
}

const PLAN: Record<BudgetPlanStatus, [string, PillTone]> = {
  DRAFT: ['Draft', 'gray'],
  SUBMITTED: ['Submitted', 'amber'],
  CHANGES_REQUESTED: ['Changes requested', 'red'],
  APPROVED: ['Approved', 'green'],
  REJECTED: ['Rejected', 'dark'],
  OPERATING: ['Operating', 'green'],
  CLOSED: ['Closed', 'dark'],
};
export function PlanStatusPill({ status }: { status: BudgetPlanStatus }) {
  const [label, tone] = PLAN[status];
  return <Pill tone={tone}>{label}</Pill>;
}

const CHANGE: Record<ChangeKind, [string, PillTone]> = { ADDED: ['New', 'blue'], MODIFIED: ['Changed', 'purple'], REMOVED: ['Removed', 'red'] };
export function ChangePill({ change }: { change: ChangeKind | null }) {
  if (!change) return null;
  const [label, tone] = CHANGE[change];
  return <Pill tone={tone}>{label}</Pill>;
}

export const fieldLabel = (field: string | null) => {
  if (!field) return 'Whole object';
  const record = recordFieldOf(field);
  if (record) return record.kind === 'agendaItems' ? 'Agenda item' : record.kind === 'assignments' ? 'Contributor' : 'Vendor';
  return FIELD_LABELS[field] ?? field;
};

// ─── snapshot lookups ────────────────────────────────────────────────────────

export function describeTarget(snapshot: PlanSnapshot | undefined, targetType: string, targetId: string): { label: string; context: string } {
  if (!snapshot) return { label: targetId.slice(0, 8), context: targetType };
  if (targetType === 'EVENT') {
    const e = snapshot.events.find((x) => x.id === targetId);
    return { label: e?.title ?? 'Removed event', context: 'Event' };
  }
  if (targetType === 'ITEM') {
    for (const e of snapshot.events) {
      const i = e.items.find((x) => x.id === targetId);
      if (i) return { label: i.name, context: `Budget item · ${e.title}` };
    }
    return { label: 'Removed item', context: 'Budget item' };
  }
  if (targetType === 'ANNUAL_PURCHASE_ITEM') {
    const a = snapshot.annualPurchases.find((x) => x.id === targetId);
    return { label: a?.name ?? 'Removed purchase', context: 'Annual purchase' };
  }
  return { label: targetId.slice(0, 8), context: targetType };
}

export function useUserNames() {
  const { data } = useUsers();
  return useMemo(() => new Map((data ?? []).map((u) => [u.id, u])), [data]);
}

// ─── comment thread ──────────────────────────────────────────────────────────

/**
 * The Chairman's request (the review item comment) followed by the discussion on it.
 * Both sides can reply.
 */
export function CommentThread({
  submissionId,
  reviewItem,
  canReply = true,
  compact,
}: {
  submissionId: string;
  /** null = general comments on the submission */
  reviewItem: ReviewItem | null;
  canReply?: boolean;
  compact?: boolean;
}) {
  const { data: comments = [] } = useComments(submissionId);
  const users = useUserNames();
  const post = usePostComment();
  const [text, setText] = useState('');
  const thread = comments.filter((c: ReviewComment) => (c.reviewItemId ?? null) === (reviewItem?.id ?? null));

  const send = () => {
    if (!text.trim()) return;
    post.mutate(
      { submissionId, body: text.trim(), reviewItemId: reviewItem?.id ?? null },
      { onSuccess: () => setText(''), onError: (e) => toast.error(apiErrorMessage(e)) },
    );
  };

  return (
    <div className={cn('flex flex-col gap-2', compact ? 'text-[12px]' : 'text-[13px]')}>
      {reviewItem?.comment && (
        <div className="rounded-md bg-[#FFF5F5] border border-[#FED7D7] px-3 py-2">
          <p className="text-[11px] font-semibold text-[#C53030]">
            {users.get(reviewItem.decidedById ?? '')?.name ?? 'Chairman'} · {formatDateTime(reviewItem.decidedAt)}
          </p>
          <p className="text-[#2D3748] whitespace-pre-wrap mt-0.5">{reviewItem.comment}</p>
        </div>
      )}
      {thread.map((c) => {
        const author = users.get(c.authorId);
        const fromBoard = author?.roleName === 'CHAIRMAN' || author?.roleName === 'FINANCIAL_CONTROLLER';
        return (
          <div key={c.id} className={cn('flex gap-2', !fromBoard && 'pl-4')}>
            <CornerDownRight size={13} className="mt-1 shrink-0 text-[#A0AEC0]" />
            <div className={cn('flex-1 rounded-md px-3 py-2 border', fromBoard ? 'bg-[#FFFAF0] border-[#FEEBC8]' : 'bg-[#F0FFF4] border-[#C6F6D5]')}>
              <p className="text-[11px] font-semibold text-text-muted">
                {author?.name ?? 'User'} · {formatDateTime(c.createdAt)}
              </p>
              <p className="text-[#2D3748] whitespace-pre-wrap mt-0.5">{c.body}</p>
            </div>
          </div>
        );
      })}
      {canReply && (
        <div className="flex items-end gap-2">
          <textarea
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            placeholder={reviewItem ? 'Reply…' : 'Write a comment…'}
            className="flex-1 rounded-md border border-[#E2E8F0] px-3 py-1.5 text-[12px] focus:outline-none focus:border-[#103633] resize-none"
          />
          <button
            type="button"
            disabled={!text.trim() || post.isPending}
            onClick={send}
            className="p-2 rounded-md bg-[#103633] text-white disabled:opacity-40"
            title="Send"
          >
            <Send size={13} />
          </button>
        </div>
      )}
    </div>
  );
}
