import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { uuidList } from 'src/common/zod/uuid-list.zod';
import { paginationQueryShape } from 'src/common/zod/pagination.zod';

export const agendaItemListQuerySchema = z.object({
  ...paginationQueryShape,
  ids: uuidList.optional(),
  eventId: uuidList.optional(),
  sortOrder: z.coerce.number().int().optional(),
  startTime: z.string().optional(),
  endTime: z.string().optional(),
  activity: z.string().optional(),
  createdAt: z.iso.datetime({ offset: true }).optional(),
  updatedAt: z.iso.datetime({ offset: true }).optional(),
});

export type AgendaItemListQuery = z.infer<typeof agendaItemListQuerySchema>;

export class AgendaItemListQueryDto extends createZodDto(agendaItemListQuerySchema) {}
