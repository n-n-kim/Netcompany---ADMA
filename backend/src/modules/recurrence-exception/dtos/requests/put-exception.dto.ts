import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { RecurrenceExceptionType } from '../../enums/recurrence-exception-type.enum';


export const PutExceptionSchema = z
  .object({
    type: z.nativeEnum(RecurrenceExceptionType),
    overrideDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'overrideDate must be YYYY-MM-DD').optional(),
    overrideSessionStartTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, 'overrideSessionStartTime must be HH:mm').optional(),
    overrideDurationMinutes: z.number().int().positive().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.type === RecurrenceExceptionType.SKIP) {
      if (data.overrideDate || data.overrideSessionStartTime || data.overrideDurationMinutes) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'SKIP exception cannot have overrideDate, overrideSessionStartTime, or overrideDurationMinutes',
        });
      }
    } else if (data.type === RecurrenceExceptionType.RESCHEDULE) {
      if (!data.overrideDate && !data.overrideSessionStartTime && !data.overrideDurationMinutes) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'RESCHEDULE exception must specify at least one override field',
        });
      }
    }
  });

export class PutExceptionDto extends createZodDto(PutExceptionSchema) {}

