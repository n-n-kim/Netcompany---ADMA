import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { RecurrenceExceptionType } from '../../enums/recurrence-exception-type.enum';
import { dateString, timeString } from '../../../event/recurrence/recurrence-schedule.schema';

type ExceptionShape = {
  type: RecurrenceExceptionType;
  overrideDate?: string | null;
  overrideSessionStartTime?: string | null;
  overrideDurationMinutes?: number | null;
};

/** SKIP không có trường override; RESCHEDULE có ít nhất một trường override. */
export function checkExceptionShape(e: ExceptionShape): string | null {
  const hasOverride =
    e.overrideDate != null || e.overrideSessionStartTime != null || e.overrideDurationMinutes != null;
  if (e.type === RecurrenceExceptionType.SKIP && hasOverride) {
    return 'SKIP exception must not have override fields';
  }
  if (e.type === RecurrenceExceptionType.RESCHEDULE && !hasOverride) {
    return 'RESCHEDULE exception requires at least one override field';
  }
  return null;
}

export const createRecurrenceExceptionSchema = z
  .object({
    eventId: z.uuid(),
    originalDate: dateString,
    type: z.enum(RecurrenceExceptionType),
    overrideDate: dateString.nullish(),
    overrideSessionStartTime: timeString.nullish(),
    overrideDurationMinutes: z.number().int().min(1).nullish(),
  })
  .superRefine((value, ctx) => {
    const message = checkExceptionShape(value);
    if (message) ctx.addIssue({ code: 'custom', message });
  });

export type CreateRecurrenceExceptionBody = z.infer<typeof createRecurrenceExceptionSchema>;

export class CreateRecurrenceExceptionBodyDto extends createZodDto(createRecurrenceExceptionSchema) {}

// Không cho đổi eventId, originalDate. Ràng buộc type/override kiểm tra trên bản đã gộp trong service.
export const patchRecurrenceExceptionSchema = z.object({
  type: z.enum(RecurrenceExceptionType).optional(),
  overrideDate: dateString.nullable().optional(),
  overrideSessionStartTime: timeString.nullable().optional(),
  overrideDurationMinutes: z.number().int().min(1).nullable().optional(),
});

export type PatchRecurrenceExceptionBody = z.infer<typeof patchRecurrenceExceptionSchema>;

export class PatchRecurrenceExceptionBodyDto extends createZodDto(patchRecurrenceExceptionSchema) {}
