import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { ClubStatus } from '../../entities/club.entity';

export const UpdateClubStatusSchema = z.object({
  status: z.nativeEnum(ClubStatus),
});

export class UpdateClubStatusDto extends createZodDto(UpdateClubStatusSchema) {}
