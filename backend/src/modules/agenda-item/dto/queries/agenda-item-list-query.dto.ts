import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { timestampFilterShape } from 'src/common/zod/list.zod';
import { paginationQueryShape } from 'src/common/zod/pagination.zod';
import { uuidList } from 'src/common/zod/uuid-list.zod';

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
