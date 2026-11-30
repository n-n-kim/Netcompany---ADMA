import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { timestampFilterShape } from 'src/common/zod/list.zod';
import { paginationQueryShape } from 'src/common/zod/pagination.zod';
import { uuidList } from 'src/common/zod/uuid-list.zod';
import { AdhocRequestStatus } from '../../enums/adhoc-request-status.enum';

export const adhocRequestListQuerySchema = z.object({
  ...paginationQueryShape,
  ids: uuidList.optional(),
  code: z.string().optional(),
  clubId: uuidList.optional(),
  fiscalYearId: uuidList.optional(),
  title: z.string().optional(),
  status: z.enum(AdhocRequestStatus).optional(),
  latestSubmissionId: uuidList.optional(),
  approvedSubmissionId: uuidList.optional(),
  approvedTotal: z.coerce.number().optional(),
  createdById: uuidList.optional(),
  ...timestampFilterShape,
});
export type AdhocRequestListQuery = z.infer<typeof adhocRequestListQuerySchema>;
export class AdhocRequestListQueryDto extends createZodDto(adhocRequestListQuerySchema) {}
