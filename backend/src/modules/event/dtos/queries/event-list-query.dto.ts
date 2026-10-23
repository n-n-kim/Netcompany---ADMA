import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { uuidList } from 'src/common/zod/uuid-list.zod';
import { paginationQueryShape } from 'src/common/zod/pagination.zod';

export const eventListQuerySchema = z.object({
  ...paginationQueryShape,
  ids: uuidList.optional(),
  budgetPlanVersionId: uuidList.optional(),
  eventIdentityId: uuidList.optional(),
  title: z.string().optional(),
  description: z.string().optional(),
  avatarUrl: z.string().optional(),
  location: z.string().optional(),
  expectedParticipants: z.coerce.number().int().optional(),
  sortOrder: z.coerce.number().int().optional(),
  createdAt: z.iso.datetime({ offset: true }).optional(),
  updatedAt: z.iso.datetime({ offset: true }).optional(),
});

export type EventListQuery = z.infer<typeof eventListQuerySchema>;

export class EventListQueryDto extends createZodDto(eventListQuerySchema) {}
