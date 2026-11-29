import { useEffect, useMemo, useRef } from 'react';
import { toast } from 'sonner';
import { useRole } from '@/features/auth';
import { useCurrentFiscalYears } from '@/features/fiscal-year';
import { apiErrorMessage } from '@/utils/api-error';
import type {
  ClubMember,
  ReviewComment as ApiComment,
  ReviewItem,
  ReviewState,
  ReviewSubmission,
  ReviewTarget,
  SnapshotEvent,
  SubmissionStatus,
} from '@/types/planning';
import { snapshotEventVendorIds } from '@/types/planning';
import type { DecisionInput, QueueRow } from '../api/reviewApi';
import {
  useClubs,
  useComments,
  useCompleteReview,
  useDecide,
  useDecideMany,
  usePostComment,
  useRejectSubmission,
  useReviewItems,
  useReviewQueue as useQueueQuery,
  useReviewState,
  useStartReview,
  useSubmission,
  useUndoDecision,
  useUsers,
} from '../api/useReview';
import { inSection, planStats, SECTION_KEYS } from '../utils/review';
import type {
  EventSectionKey,
  FieldRequest,
  PlanQueueStatus,
  ReviewComment,
  ReviewDecision,
  ReviewEvent,
  ReviewPlan,
} from '../types';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const RRULE_DAYS = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];

/** Status shown in the queue / plan header for a submission. */
export function submissionQueueStatus(status: SubmissionStatus | undefined): PlanQueueStatus {
  switch (status) {
    case 'PENDING':
      return 'PENDING_REVIEW';
    case 'IN_REVIEW':
      return 'IN_REVIEW';
    case 'CHANGES_REQUESTED':
      return 'CHANGES_REQUESTED';
    case 'APPROVED':
      return 'APPROVED';
    case 'REJECTED':
      return 'REJECTED';
    default:
      return 'NOT_SUBMITTED';
  }
}

const toDecision = (d: ReviewTarget['decision'] | undefined): ReviewDecision =>
  d === 'APPROVED' ? 'APPROVED' : d === 'CHANGE_REQUESTED' || d === 'REJECTED' ? 'CHANGE_REQUESTED' : 'PENDING';

function frequencyLabel(e: SnapshotEvent): string {
  const r = e.recurrenceRule;
  if (e.frequency === 'ONCE' || !r) return 'Once';
  const n = r.interval > 1 ? r.interval : 0;
  if (e.frequency === 'WEEKLY') return `${n ? `Every ${n} weeks` : 'Weekly'} (${(r.byWeekdays ?? []).map((d) => WEEKDAYS[d - 1]).join(', ')})`;
  if (r.monthlyMode === 'NTH_WEEKDAY' && r.bySetPos && r.byWeekday)
    return `${n ? `Every ${n} months` : 'Monthly'} (${r.bySetPos === -1 ? 'last' : `#${r.bySetPos}`} ${WEEKDAYS[r.byWeekday - 1]})`;
  return `${n ? `Every ${n} months` : 'Monthly'} (day ${r.byMonthDay})`;
}

function rrule(e: SnapshotEvent): string {
  const r = e.recurrenceRule;
  const until = e.endDate.replace(/-/g, '');
  if (e.frequency === 'ONCE' || !r) return `DTSTART=${e.startDate.replace(/-/g, '')};COUNT=1`;
  const base = `FREQ=${e.frequency};INTERVAL=${r.interval};UNTIL=${until}`;
  if (e.frequency === 'WEEKLY') return `${base};BYDAY=${(r.byWeekdays ?? []).map((d) => RRULE_DAYS[d - 1]).join(',')}`;
  if (r.monthlyMode === 'NTH_WEEKDAY' && r.byWeekday) return `${base};BYDAY=${r.bySetPos}${RRULE_DAYS[r.byWeekday - 1]}`;
  return `${base};BYMONTHDAY=${r.byMonthDay}`;
}

const hhmm = (t: string | null | undefined) => (t ? t.slice(0, 5) : '');

/** Builds the screen model of one submission. */
export function buildReviewPlan(input: {
  submission: ReviewSubmission;
  state: ReviewState | undefined;
  items: ReviewItem[];
  comments: ApiComment[];
  users: Map<string, ClubMember>;
  clubName: string;
  fiscalYear: number;
}): ReviewPlan {
  const { submission, state, items, comments, users } = input;
  const snapshot = submission.snapshot!;
  const isOrigin = submission.submitType === 'ORIGIN';
  const targetOf = new Map((state?.targets ?? []).map((t) => [`${t.targetType}:${t.targetId}`, t]));
  const itemsOf = (type: string, id: string) => items.filter((i) => i.targetType === type && i.targetId === id);
  const author = (id: string) => {
    const u = users.get(id);
    return u ? `${u.name}${u.roleName === 'CHAIRMAN' ? ' (Chairman)' : u.roleName === 'FINANCIAL_CONTROLLER' ? ' (FC)' : ''}` : 'Unknown';
  };
  const commentsOf = (type: string, id: string): ReviewComment[] => {
    const own = itemsOf(type, id);
    const ids = new Set(own.map((i) => i.id));
    const fromRequests: ReviewComment[] = own
      .filter((i) => i.decision === 'CHANGE_REQUESTED' && i.comment)
      .map((i) => ({ id: `req-${i.id}`, author: author(i.decidedById ?? ''), message: i.comment!, createdAt: i.decidedAt ?? i.createdAt }));
    const thread: ReviewComment[] = comments
      .filter((c) => c.reviewItemId && ids.has(c.reviewItemId))
      .map((c) => ({ id: c.id, author: author(c.authorId), message: c.body, createdAt: c.createdAt }));
    return [...fromRequests, ...thread].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  };
  const requestsOf = (type: string, id: string): FieldRequest[] =>
    itemsOf(type, id)
      .filter((i) => i.decision === 'CHANGE_REQUESTED')
      .map((i) => ({ reviewItemId: i.id, field: i.fieldName, comment: i.comment ?? '' }));
  const changeOf = (type: string, id: string) => {
    const t = targetOf.get(`${type}:${id}`);
    return isOrigin ? { change: null, changedFields: [] } : { change: t?.change ?? null, changedFields: t?.changedFields ?? [] };
  };
  const vendorName = new Map(snapshot.vendors.map((v) => [v.id, v.name]));
  const categoryName = new Map(snapshot.categories.map((c) => [c.id, c.name]));

  const events: ReviewEvent[] = snapshot.events.map((e, index) => {
    const target = targetOf.get(`EVENT:${e.id}`);
    const requests = requestsOf('EVENT', e.id);
    const objectDecision = toDecision(target?.decision);
    const sections = Object.fromEntries(
      SECTION_KEYS.map((k) => {
        const asked = requests.some((r) => r.field === null || inSection(k, r.field));
        return [k, asked ? 'CHANGE_REQUESTED' : objectDecision === 'APPROVED' ? 'APPROVED' : 'PENDING'];
      }),
    ) as Record<EventSectionKey, ReviewDecision>;
    const planned = e.occurrences.filter((o) => o.status === 'PLANNED' || o.status === 'SCHEDULED' || o.status === 'COMPLETED');

    // Categories of the event, in order; an item whose category is unknown goes to "Other".
    const folderIds = [...new Set([...snapshot.categories.filter((c) => (c as { eventId?: string }).eventId === e.id).map((c) => c.id), ...e.items.map((i) => i.categoryId)])];
    const folders = folderIds
      .map((cid) => ({
        id: cid,
        name: categoryName.get(cid) ?? 'Other',
        items: e.items
          .filter((i) => i.categoryId === cid)
          .map((i) => ({
            id: i.id,
            code: i.code ?? '',
            title: i.name,
            description: i.description ?? undefined,
            vendor: i.vendorId ? vendorName.get(i.vendorId) : undefined,
            unitPrice: Number(i.unitPrice),
            quantity: i.quantityMode === 'PER_PARTICIPANT' ? Number(i.quantity) * e.expectedParticipants : Number(i.quantity),
            sessionsIncluded: i.sessionCount,
            dependsOnParticipant: i.quantityMode === 'PER_PARTICIPANT',
            comments: commentsOf('ITEM', i.id),
            decision: toDecision(targetOf.get(`ITEM:${i.id}`)?.decision),
            requests: requestsOf('ITEM', i.id),
            ...changeOf('ITEM', i.id),
          })),
      }))
      .filter((f) => f.items.length > 0);

    const usedVendors = snapshotEventVendorIds(e);
    return {
      id: e.id,
      code: `EV-${String(index + 1).padStart(2, '0')}`,
      title: e.title,
      description: e.description ?? undefined,
      location: e.location ?? '—',
      expectedParticipants: e.expectedParticipants,
      frequencyLabel: frequencyLabel(e),
      timeSlot: e.startTime ? `${hhmm(e.startTime)} – ${hhmm(e.endTime)}` : 'All day',
      startDate: e.startDate,
      endDate: e.endDate,
      sessionCount: planned.length,
      rrule: rrule(e),
      agenda: e.agendaItems.map((a) => ({ id: a.id, start: hhmm(a.startTime), end: hhmm(a.endTime), activity: a.title, description: a.description ?? undefined })),
      contributors: e.assignments.map((a) => {
        const u = users.get(a.userId);
        return {
          id: a.id,
          name: u?.name ?? 'Unknown member',
          role: u?.roleName === 'CLUB_OWNER' ? 'Club owner' : 'Contributor',
          responsibility: a.responsibility || undefined,
        };
      }),
      sections,
      folders,
      requests,
      vendors: usedVendors.map((id) => {
        const v = snapshot.vendors.find((x) => x.id === id);
        return { id, name: v?.name ?? 'Unknown vendor', contactName: v?.contactName, phone: v?.phone, email: v?.email, items: e.items.filter((i) => i.vendorId === id).length };
      }),
      ...changeOf('EVENT', e.id),
    };
  });

  return {
    id: submission.id,
    code: snapshot.plan.code,
    adhoc: Boolean(snapshot.plan.adhoc),
    club: {
      id: snapshot.plan.clubId,
      name: input.clubName,
      code: input.clubName
        .split(' ')
        .map((w) => w[0])
        .join('')
        .slice(0, 3)
        .toUpperCase(),
      ownerName: [...users.values()].find((u) => u.clubId === snapshot.plan.clubId && u.roleName === 'CLUB_OWNER')?.name ?? '—',
    },
    fiscalYear: input.fiscalYear,
    versionNo: submission.sequenceNo,
    submittedAt: submission.submittedAt,
    status: submissionQueueStatus(submission.status),
    submitType: submission.submitType,
    clubNote: submission.clubNote,
    decisionNote: submission.decisionNote,
    events,
    annualPurchases: snapshot.annualPurchases.map((a) => ({
      id: a.id,
      code: a.code ?? '',
      name: a.name,
      description: a.description ?? undefined,
      vendor: a.vendorId ? vendorName.get(a.vendorId) : undefined,
      quantity: Number(a.quantity),
      unitPrice: Number(a.unitPrice),
      comments: commentsOf('ANNUAL_PURCHASE_ITEM', a.id),
      decision: toDecision(targetOf.get(`ANNUAL_PURCHASE_ITEM:${a.id}`)?.decision),
      requests: requestsOf('ANNUAL_PURCHASE_ITEM', a.id),
      ...changeOf('ANNUAL_PURCHASE_ITEM', a.id),
    })),
  };
}

/**
 * One submission as the review screens show it, and the Chairman's actions on it.
 * Keys used by the screens: an item / annual purchase id, or `${eventId}:${section}` for an event section.
 */
export function useReviewPlan(submissionId?: string) {
  const { isChairman } = useRole();
  const submission = useSubmission(submissionId);
  const state = useReviewState(submissionId);
  const items = useReviewItems(submissionId);
  const comments = useComments(submissionId);
  const users = useUsers();
  const clubs = useClubs();
  const years = useCurrentFiscalYears();

  const decide = useDecide();
  const decideMany = useDecideMany();
  const undo = useUndoDecision();
  const complete = useCompleteReview();
  const reject = useRejectSubmission();
  const start = useStartReview();
  const postComment = usePostComment();

  const status = submission.data?.status;
  const canDecide = isChairman && (status === 'PENDING' || status === 'IN_REVIEW');

  // Opening a pending submission starts its review (PENDING -> IN_REVIEW).
  const started = useRef(false);
  useEffect(() => {
    if (canDecide && status === 'PENDING' && submissionId && !started.current) {
      started.current = true;
      start.mutate(submissionId);
    }
  }, [canDecide, status, submissionId, start]);

  const userMap = useMemo(() => new Map((users.data ?? []).map((u) => [u.id, u])), [users.data]);
  const entry = useMemo(() => {
    if (!submission.data?.snapshot) return undefined;
    const clubName = clubs.data?.find((c) => c.id === submission.data!.snapshot!.plan.clubId)?.name ?? 'Club';
    const plan = buildReviewPlan({
      submission: submission.data,
      state: state.data,
      items: items.data ?? [],
      comments: comments.data ?? [],
      users: userMap,
      clubName,
      // an ad-hoc request belongs to the year being operated, a plan to the year being planned
      fiscalYear: submission.data.snapshot.plan.adhoc
        ? (years.data?.operating?.year ?? new Date().getFullYear())
        : (years.data?.planning?.year ?? new Date().getFullYear() + 1),
    });
    return { plan, stats: planStats(plan), status: plan.status, submission: submission.data, locked: !canDecide };
  }, [submission.data, state.data, items.data, comments.data, userMap, clubs.data, years.data, canDecide]);

  // ── Actions ──
  const onError = (e: unknown) => toast.error(apiErrorMessage(e));
  const targetOfKey = (key: string): { targetType: DecisionInput['targetType']; targetId: string; section?: EventSectionKey } | null => {
    if (key.includes(':')) {
      const [eventId, section] = key.split(':');
      return { targetType: 'EVENT', targetId: eventId, section: section as EventSectionKey };
    }
    const snapshot = submission.data?.snapshot;
    if (snapshot?.annualPurchases.some((a) => a.id === key)) return { targetType: 'ANNUAL_PURCHASE_ITEM', targetId: key };
    if (snapshot?.events.some((e) => e.items.some((i) => i.id === key))) return { targetType: 'ITEM', targetId: key };
    return null;
  };
  const reviewItemsOf = (targetType: string, targetId: string) =>
    (items.data ?? []).filter((i) => i.targetType === targetType && i.targetId === targetId && !i.carriedFromId);

  const store = {
    canDecide,
    busy: decide.isPending || decideMany.isPending || undo.isPending || complete.isPending || reject.isPending,
    /** APPROVED: approve the item / the event. PENDING: take back the decisions (undo). */
    decide: (key: string, decision: ReviewDecision) => {
      const t = targetOfKey(key);
      if (!t || !submissionId) return;
      if (decision === 'APPROVED') {
        decide.mutate({ submissionId, input: { targetType: t.targetType, targetId: t.targetId, decision: 'APPROVED' } }, { onError });
        return;
      }
      if (decision === 'PENDING') {
        // 'vendors' is the last section: its undo takes back every decision on the event
        const section = t.section && t.section !== 'vendors' ? t.section : null;
        const own = reviewItemsOf(t.targetType, t.targetId).filter(
          (i) => !section || i.fieldName === null || inSection(section, i.fieldName),
        );
        own.forEach((i) => undo.mutate(i.id, { onError }));
      }
    },
    /** Ask the club to change a field (null = the whole object). */
    requestChange: (key: string, message: string, field: string | null = null) => {
      const t = targetOfKey(key);
      if (!t || !submissionId) return;
      decide.mutate(
        { submissionId, input: { targetType: t.targetType, targetId: t.targetId, fieldName: field, decision: 'CHANGE_REQUESTED', comment: message } },
        { onSuccess: () => toast.success('Change requested.'), onError },
      );
    },
    undoRequest: (reviewItemId: string) => undo.mutate(reviewItemId, { onError }),
    comment: (body: string, reviewItemId: string | null) =>
      submissionId && postComment.mutate({ submissionId, body, reviewItemId }, { onError }),
    /** Approve an event without change requests at once: its information and every pending item. */
    approveEvent: (eventId: string) => {
      const event = submission.data?.snapshot?.events.find((e) => e.id === eventId);
      if (!submissionId || !event) return;
      const itemIds = new Set(event.items.map((i) => i.id));
      const pending = (state.data?.targets ?? []).filter(
        (t) => t.decision === 'PENDING' && ((t.targetType === 'EVENT' && t.targetId === eventId) || (t.targetType === 'ITEM' && itemIds.has(t.targetId))),
      );
      if (!pending.length) return;
      decideMany.mutate(
        { submissionId, items: pending.map((t) => ({ targetType: t.targetType, targetId: t.targetId, decision: 'APPROVED' as const })) },
        { onSuccess: () => toast.success(`${event.title} approved.`), onError },
      );
    },
    /** Take back the approval of an event: its information and its items go back to pending. */
    undoEvent: (eventId: string) => {
      const event = submission.data?.snapshot?.events.find((e) => e.id === eventId);
      if (!submissionId || !event) return;
      const own = [...reviewItemsOf('EVENT', eventId), ...event.items.flatMap((i) => reviewItemsOf('ITEM', i.id))].filter((i) => i.decision === 'APPROVED');
      if (!own.length) return;
      Promise.all(own.map((i) => undo.mutateAsync(i.id)))
        .then(() => toast.success(`${event.title} is back to pending.`))
        .catch(onError);
    },
    /** Approve every target that has no decision yet (optionally also drop the change requests). */
    approveAllPending: (dropRequests: boolean, onDone: () => void) => {
      if (!submissionId) return;
      const targets = state.data?.targets ?? [];
      const pending = targets.filter((t) => t.decision === 'PENDING' || (dropRequests && t.decision === 'CHANGE_REQUESTED'));
      const run = () =>
        pending.length
          ? decideMany.mutate(
              { submissionId, items: pending.map((t) => ({ targetType: t.targetType, targetId: t.targetId, decision: 'APPROVED' as const })) },
              { onSuccess: onDone, onError },
            )
          : onDone();
      if (dropRequests) {
        const requests = (items.data ?? []).filter((i) => i.decision === 'CHANGE_REQUESTED' && i.fieldName !== null && !i.carriedFromId);
        Promise.all(requests.map((r) => undo.mutateAsync(r.id)))
          .then(run)
          .catch(onError);
      } else run();
    },
    /** Approve / send the change requests: no note (only a rejection carries a reason). */
    complete: (onDone?: () => void) => submissionId && complete.mutate({ id: submissionId }, { onSuccess: () => onDone?.(), onError }),
    reject: (note: string, onDone?: () => void) =>
      submissionId && reject.mutate({ id: submissionId, note }, { onSuccess: () => onDone?.(), onError }),
  };

  return {
    entry,
    store,
    isLoading: submission.isLoading || state.isLoading || items.isLoading,
    isError: submission.isError,
  };
}

export type ReviewStore = ReturnType<typeof useReviewPlan>['store'];

/** Rows of the approval queue (one per club plan) for the old queue table. */
export function useReviewQueueRows(enabled = true) {
  const queue = useQueueQuery({}, enabled);
  const users = useUsers();
  const rows = useMemo(
    () =>
      (queue.data?.rows ?? []).map((r: QueueRow) => {
        const s = r.latestSubmission;
        const status: PlanQueueStatus =
          !s || s.status === 'WITHDRAWN'
            ? r.planStatus === 'APPROVED' || r.planStatus === 'OPERATING'
              ? 'APPROVED'
              : 'NOT_SUBMITTED'
            : submissionQueueStatus(s.status);
        const owner = (users.data ?? []).find((u) => u.clubId === r.clubId && u.roleName === 'CLUB_OWNER');
        return { row: r, status, ownerName: owner?.name ?? '—' };
      }),
    [queue.data, users.data],
  );
  return { rows, fiscalYear: queue.data?.fiscalYear ?? null, isLoading: queue.isLoading, isError: queue.isError, refetch: queue.refetch };
}
