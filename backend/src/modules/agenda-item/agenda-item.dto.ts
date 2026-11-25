import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { uuidList } from 'src/common/zod/uuid-list.zod';
import { paginationQueryShape } from 'src/common/zod/pagination.zod';
import { timestampFilterShape } from 'src/common/zod/list.zod';
import { timeString } from '../event/dtos/requests/create-event.dto';

export const agendaItemListQuerySchema = z.object({
  ...paginationQueryShape,
  limit: z.coerce.number().int().min(1).max(200).default(200),
  ids: uuidList.optional(),
  eventId: uuidList.optional(),
  sortOrder: z.coerce.number().int().optional(),
  startTime: z.string().optional(),
  endTime: z.string().optional(),
  title: z.string().optional(),
  description: z.string().optional(),
  ...timestampFilterShape,
});
export type AgendaItemListQuery = z.infer<typeof agendaItemListQuerySchema>;
export class AgendaItemListQueryDto extends createZodDto(agendaItemListQuerySchema) {}

const agendaFields = {
  startTime: timeString.nullish(),
  endTime: timeString.nullish(),
  title: z.string().trim().min(1).max(200),
  description: z.string().nullish(),
  sortOrder: z.number().int().optional(),
};

export const createAgendaItemSchema = z.object({ eventId: z.uuid(), ...agendaFields });
export type CreateAgendaItemBody = z.infer<typeof createAgendaItemSchema>;
export class CreateAgendaItemBodyDto extends createZodDto(createAgendaItemSchema) {}

export const patchAgendaItemSchema = z.object(agendaFields).partial();
export type PatchAgendaItemBody = z.infer<typeof patchAgendaItemSchema>;
export class PatchAgendaItemBodyDto extends createZodDto(patchAgendaItemSchema) {}

export const reorderAgendaSchema = z.object({ eventId: z.uuid(), ids: z.array(z.uuid()).min(1).max(200) });
export type ReorderAgendaBody = z.infer<typeof reorderAgendaSchema>;
export class ReorderAgendaBodyDto extends createZodDto(reorderAgendaSchema) {}
