import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { RoleName } from 'src/common/enums/role-name.enum';

export const updateAdminUserSchema = z.object({
  roleName: z.enum(RoleName).optional(),
  clubId: z.uuid().nullable().optional(),
  isActive: z.boolean().optional(),
}).refine((value) => Object.keys(value).length > 0, 'At least one field is required');
export class UpdateAdminUserDto extends createZodDto(updateAdminUserSchema) {}
