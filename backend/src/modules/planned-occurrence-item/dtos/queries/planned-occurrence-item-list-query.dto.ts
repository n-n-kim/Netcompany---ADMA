import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { uuidList } from 'src/common/zod/uuid-list.zod';
import { paginationQueryShape } from 'src/common/zod/pagination.zod';

export const plannedOccurrenceItemListQuerySchema = z.object({
  ...paginationQueryShape,
  ids: uuidList.optional(),
  eventId: uuidList.optional(),
  eventItemId: uuidList.optional(),
  originalDate: z.iso.date().optional(),
  isIncluded: z.stringbool().optional(),
  createdAt: z.iso.datetime({ offset: true }).optional(),
  updatedAt: z.iso.datetime({ offset: true }).optional(),
});

export type PlannedOccurrenceItemListQuery = z.infer<typeof plannedOccurrenceItemListQuerySchema>;

export class PlannedOccurrenceItemListQueryDto extends createZodDto(plannedOccurrenceItemListQuerySchema) {}
