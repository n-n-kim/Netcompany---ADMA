import { createZodDto } from 'nestjs-zod';
import z from 'zod';
import { SubmissionReason } from '../../enums/submission-reason.enum';

export const submitVersionSchema = z.object({
  submissionReason: z.nativeEnum(SubmissionReason).optional(),
  changeSummary: z.string().max(2000).optional(),
});

export class SubmitVersionDto extends createZodDto(submitVersionSchema) {}

