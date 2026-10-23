import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { uuidList } from 'src/common/zod/uuid-list.zod';
import { paginationQueryShape } from 'src/common/zod/pagination.zod';

export const contributorAssignmentListQuerySchema = z.object({
  ...paginationQueryShape,
  ids: uuidList.optional(),
  eventId: uuidList.optional(),
  userId: uuidList.optional(),
  role: z.string().optional(),
  responsibility: z.string().optional(),
  createdAt: z.iso.datetime({ offset: true }).optional(),
  updatedAt: z.iso.datetime({ offset: true }).optional(),
});

export type ContributorAssignmentListQuery = z.infer<typeof contributorAssignmentListQuerySchema>;

export class ContributorAssignmentListQueryDto extends createZodDto(contributorAssignmentListQuerySchema) {}
