import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const quantity = z.number().positive().max(99_999_999.99);
const unitPrice = z.number().min(0).max(9_999_999_999_999.99);

// Khi dependsOnParticipant = true thì quantity luôn bằng event.expectedParticipants (server tự gán).
export const createEventItemSchema = z
  .object({
    eventId: z.uuid(),
    breakdownId: z.uuid(),
    vendorId: z.uuid().nullish(),
    title: z.string().trim().min(1).max(255),
    description: z.string().nullish(),
    dependsOnParticipant: z.boolean().default(false),
    quantity: quantity.optional(),
    unitPrice,
    sortOrder: z.number().int().optional(),
  })
  .superRefine((value, ctx) => {
    if (!value.dependsOnParticipant && value.quantity === undefined) {
      ctx.addIssue({ code: 'custom', path: ['quantity'], message: 'quantity is required' });
    }
  });

export type CreateEventItemBody = z.infer<typeof createEventItemSchema>;

export class CreateEventItemBodyDto extends createZodDto(createEventItemSchema) {}

// Không cho đổi eventId, lineageId.
export const patchEventItemSchema = z.object({
  breakdownId: z.uuid().optional(),
  vendorId: z.uuid().nullable().optional(),
  title: z.string().trim().min(1).max(255).optional(),
  description: z.string().nullable().optional(),
  dependsOnParticipant: z.boolean().optional(),
  quantity: quantity.optional(),
  unitPrice: unitPrice.optional(),
  sortOrder: z.number().int().optional(),
});

export type PatchEventItemBody = z.infer<typeof patchEventItemSchema>;

export class PatchEventItemBodyDto extends createZodDto(patchEventItemSchema) {}
