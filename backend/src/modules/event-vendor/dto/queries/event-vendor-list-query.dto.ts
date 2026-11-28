import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { timestampFilterShape } from 'src/common/zod/list.zod';
import { uuidList } from 'src/common/zod/uuid-list.zod';

// ─── DTO ────────────────────────────────────────────────────────────────────

export const eventVendorListQuerySchema = z.object({
  ids: uuidList.optional(),
  eventId: uuidList.optional(),
  vendorId: uuidList.optional(),
  ...timestampFilterShape,
});
export type EventVendorListQuery = z.infer<typeof eventVendorListQuerySchema>;
export class EventVendorListQueryDto extends createZodDto(eventVendorListQuerySchema) {}
