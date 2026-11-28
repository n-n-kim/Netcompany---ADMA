import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const createItemCategorySchema = z.object({
  eventId: z.uuid(),
  name: z.string().trim().min(1).max(150),
  sortOrder: z.number().int().optional(),
});
export type CreateItemCategoryBody = z.infer<typeof createItemCategorySchema>;
export class CreateItemCategoryBodyDto extends createZodDto(createItemCategorySchema) {}
