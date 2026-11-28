import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const createCommentSchema = z.object({
  threadId: z.uuid(),
  body: z.string().trim().min(1).max(5000),
  /** the comment answered, at any level: the reply is filed under its top comment */
  replyToId: z.uuid().nullish(),
});
export class CreateCommentDto extends createZodDto(createCommentSchema) {}
