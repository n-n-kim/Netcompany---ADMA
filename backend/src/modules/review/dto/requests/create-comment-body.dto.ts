import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const createCommentSchema = z.object({
  submissionId: z.uuid(),
  reviewItemId: z.uuid().nullish(),
  /** answer to one earlier message of the same thread */
  replyToId: z.uuid().nullish(),
  body: z.string().trim().min(1).max(4000),
});
export type CreateCommentBody = z.infer<typeof createCommentSchema>;
export class CreateCommentBodyDto extends createZodDto(createCommentSchema) {}
