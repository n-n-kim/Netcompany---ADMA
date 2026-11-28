import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const patchItemCategorySchema = z.object({
  name: z.string().trim().min(1).max(150).optional(),
  sortOrder: z.number().int().optional(),
});
export type PatchItemCategoryBody = z.infer<typeof patchItemCategorySchema>;
export class PatchItemCategoryBodyDto extends createZodDto(patchItemCategorySchema) {}
