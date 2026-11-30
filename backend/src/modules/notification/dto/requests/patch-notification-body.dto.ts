import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const patchNotificationSchema = z.object({ read: z.boolean() });
export type PatchNotificationBody = z.infer<typeof patchNotificationSchema>;
export class PatchNotificationBodyDto extends createZodDto(patchNotificationSchema) {}
