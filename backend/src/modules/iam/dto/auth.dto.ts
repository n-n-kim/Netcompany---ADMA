import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export class LoginDto extends createZodDto(z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(128),
})) {}

export class GoogleLoginDto extends createZodDto(z.object({
  credential: z.string().min(1).max(10000),
})) {}
