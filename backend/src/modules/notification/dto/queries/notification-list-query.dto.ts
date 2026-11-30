import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { timestampFilterShape } from 'src/common/zod/list.zod';
import { paginationQueryShape } from 'src/common/zod/pagination.zod';
import { uuidList } from 'src/common/zod/uuid-list.zod';
import { NotificationType } from '../../enums/notification-type.enum';

/** Always limited to the caller's own notifications. */
export const notificationListQuerySchema = z.object({
  ...paginationQueryShape,
  ids: uuidList.optional(),
  type: z.enum(NotificationType).optional(),
  title: z.string().optional(),
  link: z.string().optional(),
  actorId: uuidList.optional(),
  /** true = unread only, false = read only */
  unread: z.stringbool().optional(),
  ...timestampFilterShape,
});
export type NotificationListQuery = z.infer<typeof notificationListQuerySchema>;
export class NotificationListQueryDto extends createZodDto(notificationListQuerySchema) {}
