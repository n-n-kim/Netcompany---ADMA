import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const password = z.string().min(8, 'Password must contain at least 8 characters').max(128);

export class ForgotPasswordDto extends createZodDto(z.object({ email: z.email().transform((value) => value.toLowerCase().trim()) })) {}
export class ResetPasswordDto extends createZodDto(z.object({ token: z.string().min(20), password })) {}
export class ChangePasswordDto extends createZodDto(z.object({ currentPassword: z.string().min(1), newPassword: password })) {}
export class GoogleLoginDto extends createZodDto(z.object({ credential: z.string().min(20) })) {}
