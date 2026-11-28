import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { CancellationStatus } from '../../enums/cancellation-status.enum';

export const decideCancellationSchema = z.object({
  status: z.enum([CancellationStatus.APPROVED, CancellationStatus.REJECTED]),
  decisionNote: z.string().trim().max(1000).nullish(),
});
export class DecideCancellationDto extends createZodDto(decideCancellationSchema) {}
