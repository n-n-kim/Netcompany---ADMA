import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { timestampFilterShape } from 'src/common/zod/list.zod';
import { paginationQueryShape } from 'src/common/zod/pagination.zod';
import { uuidList } from 'src/common/zod/uuid-list.zod';

export const assignmentListQuerySchema = z.object({
  ...paginationQueryShape,
  limit: z.coerce.number().int().min(1).max(200).default(200),
  ids: uuidList.optional(),
  eventId: uuidList.optional(),
  userId: uuidList.optional(),
  responsibility: z.string().optional(),
  ...timestampFilterShape,
});
export type AssignmentListQuery = z.infer<typeof assignmentListQuerySchema>;
export class AssignmentListQueryDto extends createZodDto(assignmentListQuerySchema) {}
