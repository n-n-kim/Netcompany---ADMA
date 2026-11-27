import { createZodDto } from 'nestjs-zod';
import { RoleName } from 'src/common/enums/role-name.enum';
import { z } from 'zod';

export const adminUserListSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  search: z.string().trim().optional(),
  roleName: z.enum(RoleName).optional(),
  clubId: z.uuid().optional(),
  isActive: z.preprocess((value) => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
  }, z.boolean().optional()),
});
export class AdminUserListDto extends createZodDto(adminUserListSchema) {}

export const updateAdminUserSchema = z.object({
  roleName: z.enum(RoleName).optional(),
  clubId: z.uuid().nullable().optional(),
  isActive: z.boolean().optional(),
}).refine((value) => Object.keys(value).length > 0, 'At least one field is required');
export class UpdateAdminUserDto extends createZodDto(updateAdminUserSchema) {}
