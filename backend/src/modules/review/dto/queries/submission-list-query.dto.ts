import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { timestampFilterShape } from 'src/common/zod/list.zod';
import { paginationQueryShape } from 'src/common/zod/pagination.zod';
import { uuidList } from 'src/common/zod/uuid-list.zod';
import { SubmitType, SubmissionStatus } from '../../enums/review.enum';

// ─── Submissions ────────────────────────────────────────────────────────────

export const submissionListQuerySchema = z.object({
  ...paginationQueryShape,
  ids: uuidList.optional(),
  budgetPlanId: uuidList.optional(),
  adhocRequestId: uuidList.optional(),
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
  /** Calculation helper: rounds of annual plans (default) or of ad-hoc requests. */
  source: z.enum(['PLAN', 'ADHOC']).optional(),
  ...timestampFilterShape,
});
export type SubmissionListQuery = z.infer<typeof submissionListQuerySchema>;
export class SubmissionListQueryDto extends createZodDto(submissionListQuerySchema) {}
