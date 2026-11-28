import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { timestampFilterShape } from 'src/common/zod/list.zod';
import { uuidList } from 'src/common/zod/uuid-list.zod';
import { CancellationStatus } from '../../enums/cancellation-status.enum';

// ─── cancellation requests ───────────────────────────────────────────────────

export const cancellationListSchema = z.object({
  ids: uuidList.optional(),
  occurrenceId: uuidList.optional(),
  reason: z.string().optional(),
  status: z.enum(CancellationStatus).optional(),
  requestedBy: uuidList.optional(),
  decidedBy: uuidList.optional(),
  decidedAt: z.iso.datetime({ offset: true }).optional(),
  decisionNote: z.string().optional(),
  ...timestampFilterShape,
});
export class CancellationListDto extends createZodDto(cancellationListSchema) {}
