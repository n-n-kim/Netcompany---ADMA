import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

// Không cho đổi budgetPlanVersionId, eventIdentityId.
export const patchEventSchema = z.object({
  title: z.string().trim().min(1).max(255).optional(),
  description: z.string().nullable().optional(),
  avatarUrl: z.string().max(1000).nullable().optional(),
  location: z.string().trim().min(1).max(500).optional(),
  expectedParticipants: z.number().int().positive().optional(),
  sortOrder: z.number().int().optional(),
});

export type PatchEventBody = z.infer<typeof patchEventSchema>;

export class PatchEventBodyDto extends createZodDto(patchEventSchema) {}
