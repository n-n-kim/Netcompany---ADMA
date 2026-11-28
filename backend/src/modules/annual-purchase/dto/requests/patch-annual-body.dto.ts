import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { annualFields } from './create-annual-body.dto';

export const patchAnnualSchema = z.object(annualFields).partial();
export type PatchAnnualBody = z.infer<typeof patchAnnualSchema>;
export class PatchAnnualBodyDto extends createZodDto(patchAnnualSchema) {}
