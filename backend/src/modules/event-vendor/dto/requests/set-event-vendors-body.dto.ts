import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const setEventVendorsSchema = z.object({
  eventId: z.uuid(),
  /** The full list: vendors not in it are removed from the event. */
  vendorIds: z.array(z.uuid()).max(200),
});
export type SetEventVendorsBody = z.infer<typeof setEventVendorsSchema>;
export class SetEventVendorsBodyDto extends createZodDto(setEventVendorsSchema) {}
