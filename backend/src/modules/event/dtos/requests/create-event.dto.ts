import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const createEventSchema = z.object({
  budgetPlanVersionId: z.uuid(),
  title: z.string().trim().min(1).max(255),
  description: z.string().nullish(),
  avatarUrl: z.string().max(1000).nullish(),
  location: z.string().trim().min(1).max(500),
  expectedParticipants: z.number().int().positive(),
  sortOrder: z.number().int().optional(),
});

export type CreateEventBody = z.infer<typeof createEventSchema>;

export class CreateEventBodyDto extends createZodDto(createEventSchema) {}
