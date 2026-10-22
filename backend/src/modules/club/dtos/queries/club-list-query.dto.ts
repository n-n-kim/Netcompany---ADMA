import { createZodDto } from 'nestjs-zod';
import z from 'zod';
import { ClubStatus } from '../../enums/club-status.enum';

export const clubListQuerySchema = z.object({
  limit: z.coerce.number().min(1).max(50).catch(10),
  search: z.string().optional().catch(''),
  status: z.nativeEnum(ClubStatus).optional(),
  cursor: z.string().uuid().optional(),
});

export class ClubListQueryDto extends createZodDto(clubListQuerySchema) {}

