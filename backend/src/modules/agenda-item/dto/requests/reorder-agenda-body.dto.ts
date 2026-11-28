import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const reorderAgendaSchema = z.object({ eventId: z.uuid(), ids: z.array(z.uuid()).min(1).max(200) });
export type ReorderAgendaBody = z.infer<typeof reorderAgendaSchema>;
export class ReorderAgendaBodyDto extends createZodDto(reorderAgendaSchema) {}
