import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { eventFieldsShape } from './create-event.dto';

// budgetPlanId, approvalState, createdBy are not editable.
export const patchEventSchema = z.object(eventFieldsShape).partial();

export type PatchEventBody = z.infer<typeof patchEventSchema>;

export class PatchEventBodyDto extends createZodDto(patchEventSchema) {}
