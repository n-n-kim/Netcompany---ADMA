import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import {
  refineSchedule,
  scheduleBaseShape,
  scheduleFieldsShape,
} from '../../../event/recurrence/recurrence-schedule.schema';

// Ba cột dẫn xuất (occurrenceCount, firstOccurrenceAt, lastOccurrenceAt) không có trong body.
export const createRecurrenceRuleSchema = z
  .object({ eventId: z.uuid(), ...scheduleFieldsShape })
  .superRefine(refineSchedule);

export type CreateRecurrenceRuleBody = z.infer<typeof createRecurrenceRuleSchema>;

export class CreateRecurrenceRuleBodyDto extends createZodDto(createRecurrenceRuleSchema) {}

// Không cho đổi eventId. Ràng buộc chéo được kiểm tra trên bản đã gộp trong service.
export const patchRecurrenceRuleSchema = z.object(scheduleBaseShape).partial();

export type PatchRecurrenceRuleBody = z.infer<typeof patchRecurrenceRuleSchema>;

export class PatchRecurrenceRuleBodyDto extends createZodDto(patchRecurrenceRuleSchema) {}
