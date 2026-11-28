import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { agendaFields } from './create-agenda-item-body.dto';

export const patchAgendaItemSchema = z.object(agendaFields).partial();
export type PatchAgendaItemBody = z.infer<typeof patchAgendaItemSchema>;
export class PatchAgendaItemBodyDto extends createZodDto(patchAgendaItemSchema) {}
