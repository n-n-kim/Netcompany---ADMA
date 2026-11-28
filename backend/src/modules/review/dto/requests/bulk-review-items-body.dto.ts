import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { decisionInput } from './upsert-review-item-body.dto';

export const bulkReviewItemsSchema = z.object({
  submissionId: z.uuid(),
  items: z.array(decisionInput).min(1).max(2000),
});
export type BulkReviewItemsBody = z.infer<typeof bulkReviewItemsSchema>;
export class BulkReviewItemsBodyDto extends createZodDto(bulkReviewItemsSchema) {}
