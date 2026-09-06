import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { ClubStatus } from '../../entities/club.entity';

export const CreateClubSchema = z.object({
  name: z.string().trim().min(1, { message: 'Name is required' }).max(120),
  code: z.string().trim().min(1, { message: 'Code is required' }).max(12),
  description: z.string().trim().nullable().optional(),
  memberCount: z.number().int().min(0).optional(),
  status: z.nativeEnum(ClubStatus).optional(),
});

export class CreateClubDto extends createZodDto(CreateClubSchema) {}
