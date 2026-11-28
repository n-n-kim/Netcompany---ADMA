import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const clubResolutionSchema = z.object({ resolved: z.boolean() });
export type ClubResolutionBody = z.infer<typeof clubResolutionSchema>;
export class ClubResolutionBodyDto extends createZodDto(clubResolutionSchema) {}
