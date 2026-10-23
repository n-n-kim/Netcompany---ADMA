import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { uuidList } from 'src/common/zod/uuid-list.zod';
import { paginationQueryShape } from 'src/common/zod/pagination.zod';
import { RecurrenceExceptionType } from '../../enums/recurrence-exception-type.enum';

export const recurrenceExceptionListQuerySchema = z.object({
  ...paginationQueryShape,
  ids: uuidList.optional(),
  eventId: uuidList.optional(),
  originalDate: z.iso.date().optional(),
  type: z.enum(RecurrenceExceptionType).optional(),
  overrideDate: z.iso.date().optional(),
  overrideSessionStartTime: z.string().optional(),
  overrideDurationMinutes: z.coerce.number().int().optional(),
  createdAt: z.iso.datetime({ offset: true }).optional(),
  updatedAt: z.iso.datetime({ offset: true }).optional(),
});

export type RecurrenceExceptionListQuery = z.infer<typeof recurrenceExceptionListQuerySchema>;

export class RecurrenceExceptionListQueryDto extends createZodDto(recurrenceExceptionListQuerySchema) {}
