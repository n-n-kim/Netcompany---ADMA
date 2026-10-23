import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { uuidList } from 'src/common/zod/uuid-list.zod';
import { paginationQueryShape } from 'src/common/zod/pagination.zod';

export const eventItemListQuerySchema = z.object({
  ...paginationQueryShape,
  ids: uuidList.optional(),
  eventId: uuidList.optional(),
  lineageId: uuidList.optional(),
  breakdownId: uuidList.optional(),
  vendorId: uuidList.optional(),
  title: z.string().optional(),
  description: z.string().optional(),
  dependsOnParticipant: z.stringbool().optional(),
  quantity: z.coerce.number().optional(),
  unitPrice: z.coerce.number().optional(),
  sortOrder: z.coerce.number().int().optional(),
  createdAt: z.iso.datetime({ offset: true }).optional(),
  updatedAt: z.iso.datetime({ offset: true }).optional(),
});

export type EventItemListQuery = z.infer<typeof eventItemListQuerySchema>;

export class EventItemListQueryDto extends createZodDto(eventItemListQuerySchema) {}
