import { createZodDto } from 'nestjs-zod';
import z from 'zod';
import { ClubStatus } from '../../enums/club-status.enum';

export const clubListQuerySchema = z.object({
  page: z.coerce.number().min(1).catch(1),
  limit: z.coerce.number().min(1).max(50).catch(10),
  search: z.string().optional().catch(''),
  status: z.nativeEnum(ClubStatus).optional(),
});

export class ClubListQueryDto extends createZodDto(clubListQuerySchema) {}


