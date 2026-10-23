import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { uuidList } from 'src/common/zod/uuid-list.zod';
import { paginationQueryShape } from 'src/common/zod/pagination.zod';
import { RecurrenceFrequency } from '../../enums/recurrence-frequency.enum';

const intList = z
  .string()
  .transform((s) => s.split(',').map((x) => Number(x.trim())))
  .pipe(z.array(z.number().int()).min(1).max(31));

export const recurrenceRuleListQuerySchema = z.object({
  ...paginationQueryShape,
  ids: uuidList.optional(),
  eventId: uuidList.optional(),
  frequency: z.enum(RecurrenceFrequency).optional(),
  interval: z.coerce.number().int().optional(),
  /** a,b,c → các thứ mà rule phải chứa */
  byWeekday: intList.optional(),
  byMonthDay: intList.optional(),
  activeFromMonth: z.coerce.number().int().optional(),
  activeToMonth: z.coerce.number().int().optional(),
  seriesStartDate: z.iso.date().optional(),
  seriesEndDate: z.iso.date().optional(),
  sessionStartTime: z.string().optional(),
  sessionDurationMinutes: z.coerce.number().int().optional(),
  timezone: z.string().optional(),
  occurrenceCount: z.coerce.number().int().optional(),
  firstOccurrenceAt: z.iso.datetime({ offset: true }).optional(),
  lastOccurrenceAt: z.iso.datetime({ offset: true }).optional(),
  createdAt: z.iso.datetime({ offset: true }).optional(),
  updatedAt: z.iso.datetime({ offset: true }).optional(),
});

export type RecurrenceRuleListQuery = z.infer<typeof recurrenceRuleListQuerySchema>;

export class RecurrenceRuleListQueryDto extends createZodDto(recurrenceRuleListQuerySchema) {}
