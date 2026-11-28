import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const patchAssignmentSchema = z.object({ responsibility: z.string().trim().min(1).max(255) });
export type PatchAssignmentBody = z.infer<typeof patchAssignmentSchema>;
export class PatchAssignmentBodyDto extends createZodDto(patchAssignmentSchema) {}
