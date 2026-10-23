import { createZodDto } from 'nestjs-zod';
import z from 'zod';

export const userListQuerySchema = z.object({
  page: z.coerce.number().min(1).catch(1),
  limit: z.coerce.number().min(1).max(50).catch(10),
  search: z.string().optional().catch(''),
  clubId: z.string().uuid().optional().catch(undefined),
});

export class UserListQueryDto extends createZodDto(userListQuerySchema) {}

