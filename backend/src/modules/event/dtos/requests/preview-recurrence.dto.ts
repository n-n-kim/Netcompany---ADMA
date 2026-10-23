import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import {
  refineSchedule,
  scheduleFieldsShape,
} from '../../recurrence/recurrence-schedule.schema';

export const previewRecurrenceSchema = z
  .object({ ...scheduleFieldsShape, fiscalYearId: z.uuid() })
  .superRefine(refineSchedule);

export type PreviewRecurrenceBody = z.infer<typeof previewRecurrenceSchema>;

export class PreviewRecurrenceBodyDto extends createZodDto(previewRecurrenceSchema) {}
