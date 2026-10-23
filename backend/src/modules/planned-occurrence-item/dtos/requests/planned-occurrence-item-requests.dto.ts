import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

// Chỉ lưu các dòng "bỏ item khỏi buổi" (isIncluded = false); mặc định mọi item đều được chọn ở mọi buổi.
export const createPlannedOccurrenceItemSchema = z.object({
  eventItemId: z.uuid(),
  originalDate: z.iso.date(),
});

export type CreatePlannedOccurrenceItemBody = z.infer<typeof createPlannedOccurrenceItemSchema>;

export class CreatePlannedOccurrenceItemBodyDto extends createZodDto(createPlannedOccurrenceItemSchema) {}
