import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { timeString } from '../../../event/recurrence/recurrence-schedule.schema';

export const createAgendaItemSchema = z.object({
  eventId: z.uuid(),
  startTime: timeString,
  endTime: timeString,
  activity: z.string().trim().min(1).max(255),
  sortOrder: z.number().int().optional(),
});

export type CreateAgendaItemBody = z.infer<typeof createAgendaItemSchema>;

export class CreateAgendaItemBodyDto extends createZodDto(createAgendaItemSchema) {}

// Không cho đổi eventId.
export const patchAgendaItemSchema = z.object({
  startTime: timeString.optional(),
  endTime: timeString.optional(),
  activity: z.string().trim().min(1).max(255).optional(),
  sortOrder: z.number().int().optional(),
});

export type PatchAgendaItemBody = z.infer<typeof patchAgendaItemSchema>;

export class PatchAgendaItemBodyDto extends createZodDto(patchAgendaItemSchema) {}
