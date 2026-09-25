import { createZodDto } from 'nestjs-zod';
import z from 'zod';

export const userListQuerySchema = z.object({
  limit: z.coerce.number().min(1).max(50).catch(10),
  search: z.string().optional().catch(''),
  cursor: z.string().uuid().optional(),
});

export class UserListQueryDto extends createZodDto(userListQuerySchema) {}
