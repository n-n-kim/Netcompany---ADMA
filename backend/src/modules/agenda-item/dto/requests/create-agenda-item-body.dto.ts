import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { timeString } from '../../../event/dto/requests/create-event.dto';

export const agendaFields = {
  startTime: timeString.nullish(),
  endTime: timeString.nullish(),
  title: z.string().trim().min(1).max(200),
  description: z.string().nullish(),
  sortOrder: z.number().int().optional(),
};

export const createAgendaItemSchema = z.object({ eventId: z.uuid(), ...agendaFields });
export type CreateAgendaItemBody = z.infer<typeof createAgendaItemSchema>;
export class CreateAgendaItemBodyDto extends createZodDto(createAgendaItemSchema) {}
