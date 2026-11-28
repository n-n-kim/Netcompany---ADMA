import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const createAssignmentSchema = z.object({
  eventId: z.uuid(),
  userId: z.uuid(),
  responsibility: z.string().trim().min(1).max(255),
});
export type CreateAssignmentBody = z.infer<typeof createAssignmentSchema>;
export class CreateAssignmentBodyDto extends createZodDto(createAssignmentSchema) {}
