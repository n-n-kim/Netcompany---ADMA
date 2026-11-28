import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const patchCommentSchema = z.object({ body: z.string().trim().min(1).max(4000) });
export type PatchCommentBody = z.infer<typeof patchCommentSchema>;
export class PatchCommentBodyDto extends createZodDto(patchCommentSchema) {}
