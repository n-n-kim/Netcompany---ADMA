import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { ClubStatus } from '../../entities/club.entity';

export const UpdateClubSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  code: z.string().trim().min(1).max(12).optional(),
  description: z.string().trim().nullable().optional(),
  memberCount: z.number().int().min(0).optional(),
  status: z.nativeEnum(ClubStatus).optional(),
});

export class UpdateClubDto extends createZodDto(UpdateClubSchema) {}
