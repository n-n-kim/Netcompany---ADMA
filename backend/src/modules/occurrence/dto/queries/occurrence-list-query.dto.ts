import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { timestampFilterShape } from 'src/common/zod/list.zod';
import { paginationQueryShape } from 'src/common/zod/pagination.zod';
import { uuidList } from 'src/common/zod/uuid-list.zod';
import { OccurrenceSource, OccurrenceStatus } from '../../enums/occurrence.enum';

/**
 * Dates of events. During planning they are written only through POST/PATCH /events
 * (the frontend keeps them in state), so this module only lists them.
 * PATCH for the operation phase (COMPLETED / CANCELLED) comes with the operation feature.
 */
export const occurrenceListQuerySchema = z.object({
  ...paginationQueryShape,
  limit: z.coerce.number().int().min(1).max(500).default(500),
  ids: uuidList.optional(),
  eventId: uuidList.optional(),
  occurrenceDate: z.iso.date().optional(),
  startTime: z.string().optional(),
  endTime: z.string().optional(),
  source: z.enum(OccurrenceSource).optional(),
  status: z.enum(OccurrenceStatus).optional(),
  note: z.string().optional(),
  ...timestampFilterShape,
});
export type OccurrenceListQuery = z.infer<typeof occurrenceListQuerySchema>;
export class OccurrenceListQueryDto extends createZodDto(occurrenceListQuerySchema) {}
