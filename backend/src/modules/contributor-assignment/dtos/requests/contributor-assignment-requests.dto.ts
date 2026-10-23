import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const createContributorAssignmentSchema = z.object({
  eventId: z.uuid(),
  userId: z.uuid(),
  role: z.string().trim().min(1).max(50),
  responsibility: z.string().nullish(),
});

export type CreateContributorAssignmentBody = z.infer<typeof createContributorAssignmentSchema>;

export class CreateContributorAssignmentBodyDto extends createZodDto(createContributorAssignmentSchema) {}

// PATCH chỉ đổi role, responsibility.
export const patchContributorAssignmentSchema = z.object({
  role: z.string().trim().min(1).max(50).optional(),
  responsibility: z.string().nullable().optional(),
});

export type PatchContributorAssignmentBody = z.infer<typeof patchContributorAssignmentSchema>;

export class PatchContributorAssignmentBodyDto extends createZodDto(patchContributorAssignmentSchema) {}
