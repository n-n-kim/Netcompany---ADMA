import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const PatchEventSchema = z.object({
  title: z.string().min(1).max(255).optional(),
  description: z.string().optional().nullable(),
  avatarUrl: z.string().url().optional().nullable().or(z.literal('')),
  location: z.string().min(1).max(500).optional(),
  expectedParticipants: z.number().int().positive().optional(),
  sortOrder: z.number().int().optional(),
});

export class PatchEventDto extends createZodDto(PatchEventSchema) {}

