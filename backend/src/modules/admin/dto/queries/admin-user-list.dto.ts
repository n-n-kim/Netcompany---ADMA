import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { RoleName } from 'src/common/enums/role-name.enum';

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
