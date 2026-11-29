import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { ApprovalState } from 'src/common/enums/approval-state.enum';
import { paginationQueryShape } from 'src/common/zod/pagination.zod';
import { uuidList } from 'src/common/zod/uuid-list.zod';
import { EventFrequency } from '../../enums/event-frequency.enum';

// recurrenceRule (jsonb) is not filterable.
export const eventListQuerySchema = z.object({
  ...paginationQueryShape,
  ids: uuidList.optional(),
  budgetPlanId: uuidList.optional(),
  adhocRequestId: uuidList.optional(),
  createdById: uuidList.optional(),
  title: z.string().optional(),
  description: z.string().optional(),
  location: z.string().optional(),
  expectedParticipants: z.coerce.number().int().optional(),
  frequency: z.enum(EventFrequency).optional(),
  startDate: z.iso.date().optional(),
  endDate: z.iso.date().optional(),
  startTime: z.string().optional(),
  endTime: z.string().optional(),
  timezone: z.string().optional(),
  approvalState: z.enum(ApprovalState).optional(),
  createdAt: z.iso.datetime({ offset: true }).optional(),
  updatedAt: z.iso.datetime({ offset: true }).optional(),
});

export type EventListQuery = z.infer<typeof eventListQuerySchema>;

export class EventListQueryDto extends createZodDto(eventListQuerySchema) {}
