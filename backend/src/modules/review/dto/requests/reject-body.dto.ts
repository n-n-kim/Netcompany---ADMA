import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const rejectSchema = z.object({ decisionNote: z.string().trim().min(1).max(4000) });
export type RejectBody = z.infer<typeof rejectSchema>;
export class RejectBodyDto extends createZodDto(rejectSchema) {}
