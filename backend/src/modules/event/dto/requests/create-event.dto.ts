import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { OccurrenceSource, OccurrenceStatus } from '../../../occurrence/enums/occurrence.enum';
import { EventFrequency } from '../../enums/event-frequency.enum';
import { recurrenceRuleSchema } from '../../services/recurrence/recurrence-rule';

export const timeString = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, 'Time must be HH:mm or HH:mm:ss')
  .transform((v) => (v.length === 5 ? `${v}:00` : v));

/**
 * The dates of the event as kept in the frontend state (generated there from the rule, then
 * edited on the calendar). The server re-checks them against the rule before saving.
 */
export const occurrenceInputSchema = z.object({
  occurrenceDate: z.iso.date(),
  source: z.enum(OccurrenceSource),
  /** Planning only knows these two; EXCLUDED is allowed on RULE dates only. */
  status: z.enum([OccurrenceStatus.PLANNED, OccurrenceStatus.EXCLUDED]).default(OccurrenceStatus.PLANNED),
  startTime: timeString.nullish(),
  endTime: timeString.nullish(),
  note: z.string().max(255).nullish(),
});

export type OccurrenceInput = z.infer<typeof occurrenceInputSchema>;

/** Fields shared by create and patch. Cross-field checks run in the service (they need the stored values on patch). */
export const eventFieldsShape = {
  title: z.string().trim().min(1).max(200),
  description: z.string().nullish(),
  location: z.string().trim().max(255).nullish(),
  expectedParticipants: z.number().int().min(0),
  frequency: z.enum(EventFrequency),
  /** null for ONCE */
  recurrenceRule: recurrenceRuleSchema.nullish(),
  startDate: z.iso.date(),
  endDate: z.iso.date(),
  startTime: timeString.nullish(),
  endTime: timeString.nullish(),
  timezone: z.string().max(50),
  /** Optional: without it the server generates the dates from the rule (all PLANNED). */
  occurrences: z.array(occurrenceInputSchema).max(400).optional(),
};

export const createEventSchema = z
  .object({
    /** Event of the annual plan ... */
    budgetPlanId: z.uuid().optional(),
    /** ... or of an existing ad-hoc request (re-creating its event) ... */
    adhocRequestId: z.uuid().optional(),
    /** ... or a new ad-hoc event: its ad-hoc request is created with it (exactly one of the three). */
    adhoc: z.literal(true).optional(),
    ...eventFieldsShape,
    expectedParticipants: eventFieldsShape.expectedParticipants.default(0),
    timezone: eventFieldsShape.timezone.default('Asia/Ho_Chi_Minh'),
  })
  .refine((b) => [b.budgetPlanId, b.adhocRequestId, b.adhoc].filter(Boolean).length === 1, {
    message: 'Send one of budgetPlanId, adhocRequestId or adhoc',
    path: ['budgetPlanId'],
  });

export type CreateEventBody = z.infer<typeof createEventSchema>;

export class CreateEventBodyDto extends createZodDto(createEventSchema) {}
