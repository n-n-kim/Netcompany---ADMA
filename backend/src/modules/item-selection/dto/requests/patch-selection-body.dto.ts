import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const patchSelectionSchema = z.object({ quantityOverride: z.number().positive().nullable() });
export type PatchSelectionBody = z.infer<typeof patchSelectionSchema>;
export class PatchSelectionBodyDto extends createZodDto(patchSelectionSchema) {}
