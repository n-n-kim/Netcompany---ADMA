import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { uuidList } from 'src/common/zod/uuid-list.zod';
import { paginationQueryShape } from 'src/common/zod/pagination.zod';
import { timestampFilterShape } from 'src/common/zod/list.zod';
import { ReviewDecision, ReviewTargetType, SubmissionStatus, SubmitType } from './enums/review.enum';

// ─── Submissions ────────────────────────────────────────────────────────────

export const submissionListQuerySchema = z.object({
  ...paginationQueryShape,
  ids: uuidList.optional(),
  budgetPlanId: uuidList.optional(),
  sequenceNo: z.coerce.number().int().optional(),
  submitType: z.enum(SubmitType).optional(),
  status: z.enum(SubmissionStatus).optional(),
  baseSubmissionId: uuidList.optional(),
  snapshotTotal: z.coerce.number().optional(),
  deltaTotal: z.coerce.number().optional(),
  clubNote: z.string().optional(),
  submittedById: uuidList.optional(),
  submittedAt: z.iso.datetime({ offset: true }).optional(),
  reviewedById: uuidList.optional(),
  reviewedAt: z.iso.datetime({ offset: true }).optional(),
  decisionNote: z.string().optional(),
  /** Calculation helper: only submissions of plans of this fiscal year. */
  fiscalYearId: z.uuid().optional(),
  ...timestampFilterShape,
});
export type SubmissionListQuery = z.infer<typeof submissionListQuerySchema>;
export class SubmissionListQueryDto extends createZodDto(submissionListQuerySchema) {}

export const createSubmissionSchema = z.object({
  budgetPlanId: z.uuid(),
});
export type CreateSubmissionBody = z.infer<typeof createSubmissionSchema>;
export class CreateSubmissionBodyDto extends createZodDto(createSubmissionSchema) {}

export const decisionNoteSchema = z.object({ decisionNote: z.string().trim().max(4000).nullish() });
export type DecisionNoteBody = z.infer<typeof decisionNoteSchema>;
export class DecisionNoteBodyDto extends createZodDto(decisionNoteSchema) {}

export const rejectSchema = z.object({ decisionNote: z.string().trim().min(1).max(4000) });
export type RejectBody = z.infer<typeof rejectSchema>;
export class RejectBodyDto extends createZodDto(rejectSchema) {}

// ─── Review items ───────────────────────────────────────────────────────────

export const reviewItemListQuerySchema = z.object({
  ...paginationQueryShape,
  limit: z.coerce.number().int().min(1).max(2000).default(2000),
  ids: uuidList.optional(),
  submissionId: uuidList.optional(),
  targetType: z.enum(ReviewTargetType).optional(),
  targetId: uuidList.optional(),
  fieldName: z.string().optional(),
  decision: z.enum(ReviewDecision).optional(),
  comment: z.string().optional(),
  carriedFromId: uuidList.optional(),
  resolvedInSubmissionId: uuidList.optional(),
  decidedById: uuidList.optional(),
  decidedAt: z.iso.datetime({ offset: true }).optional(),
  ...timestampFilterShape,
});
export type ReviewItemListQuery = z.infer<typeof reviewItemListQuerySchema>;
export class ReviewItemListQueryDto extends createZodDto(reviewItemListQuerySchema) {}

const decisionInput = z
  .object({
    targetType: z.enum(ReviewTargetType),
    targetId: z.uuid(),
    /** null / omitted = the whole object */
    fieldName: z.string().max(60).nullish(),
    decision: z.enum([ReviewDecision.APPROVED, ReviewDecision.CHANGE_REQUESTED, ReviewDecision.REJECTED]),
    comment: z.string().trim().max(4000).nullish(),
  })
  .refine((d) => d.decision !== ReviewDecision.CHANGE_REQUESTED || Boolean(d.comment), {
    message: 'A change request needs a comment',
    path: ['comment'],
  });
export type DecisionInput = z.infer<typeof decisionInput>;

export const upsertReviewItemSchema = z.object({ submissionId: z.uuid() }).and(decisionInput);
export type UpsertReviewItemBody = z.infer<typeof upsertReviewItemSchema>;
export class UpsertReviewItemBodyDto extends createZodDto(upsertReviewItemSchema) {}

export const bulkReviewItemsSchema = z.object({
  submissionId: z.uuid(),
  items: z.array(decisionInput).min(1).max(2000),
});
export type BulkReviewItemsBody = z.infer<typeof bulkReviewItemsSchema>;
export class BulkReviewItemsBodyDto extends createZodDto(bulkReviewItemsSchema) {}

export const clubResolutionSchema = z.object({ resolved: z.boolean() });
export type ClubResolutionBody = z.infer<typeof clubResolutionSchema>;
export class ClubResolutionBodyDto extends createZodDto(clubResolutionSchema) {}

// ─── Comments ───────────────────────────────────────────────────────────────

export const commentListQuerySchema = z.object({
  ...paginationQueryShape,
  limit: z.coerce.number().int().min(1).max(500).default(500),
  ids: uuidList.optional(),
  submissionId: uuidList.optional(),
  reviewItemId: uuidList.optional(),
  authorId: uuidList.optional(),
  replyToId: uuidList.optional(),
  body: z.string().optional(),
  ...timestampFilterShape,
});
export type CommentListQuery = z.infer<typeof commentListQuerySchema>;
export class CommentListQueryDto extends createZodDto(commentListQuerySchema) {}

export const createCommentSchema = z.object({
  submissionId: z.uuid(),
  reviewItemId: z.uuid().nullish(),
  /** answer to one earlier message of the same thread */
  replyToId: z.uuid().nullish(),
  body: z.string().trim().min(1).max(4000),
});
export type CreateCommentBody = z.infer<typeof createCommentSchema>;
export class CreateCommentBodyDto extends createZodDto(createCommentSchema) {}

export const patchCommentSchema = z.object({ body: z.string().trim().min(1).max(4000) });
export type PatchCommentBody = z.infer<typeof patchCommentSchema>;
export class PatchCommentBodyDto extends createZodDto(patchCommentSchema) {}

// ─── Queue ──────────────────────────────────────────────────────────────────

export const reviewQueueQuerySchema = z.object({
  ...paginationQueryShape,
  limit: z.coerce.number().int().min(1).max(100).default(50),
  /** default: the planning year (next year) */
  fiscalYearId: z.uuid().optional(),
  status: z.string().optional(),
  q: z.string().optional(),
});
export type ReviewQueueQuery = z.infer<typeof reviewQueueQuerySchema>;
export class ReviewQueueQueryDto extends createZodDto(reviewQueueQuerySchema) {}
