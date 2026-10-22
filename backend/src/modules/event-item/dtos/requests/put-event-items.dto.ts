import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const EventItemInputSchema = z.object({
  id: z.string().uuid().optional(),
  lineageId: z.string().uuid().optional(),
  breakdownId: z.string().uuid(),
  vendorId: z.string().uuid().optional().nullable(),
  title: z.string().min(1, 'Title is required').max(255),
  description: z.string().optional().nullable(),
  dependsOnParticipant: z.boolean().default(false),
  quantity: z.number().positive('Quantity must be greater than 0'),
  unitPrice: z.number().min(0, 'UnitPrice cannot be negative'),
  sortOrder: z.number().int().default(0),
});

export const PutEventItemsSchema = z.object({
  items: z.array(EventItemInputSchema),
});

export class PutEventItemsDto extends createZodDto(PutEventItemsSchema) {}

