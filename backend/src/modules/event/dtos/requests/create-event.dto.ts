import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { RecurrenceFrequency } from '../../../recurrence-rule/enums/recurrence-frequency.enum';


export const RecurrenceRuleInputSchema = z.object({
  frequency: z.nativeEnum(RecurrenceFrequency),
  interval: z.number().int().min(1).default(1),
  byWeekday: z.array(z.number().int().min(1).max(7)).optional().nullable(),
  byMonthDay: z.array(z.number().int().min(1).max(31)).optional().nullable(),
  activeFromMonth: z.number().int().min(1).max(12).optional().nullable(),
  activeToMonth: z.number().int().min(1).max(12).optional().nullable(),
  seriesStartDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'seriesStartDate must be YYYY-MM-DD'),
  seriesEndDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'seriesEndDate must be YYYY-MM-DD'),
  sessionStartTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, 'sessionStartTime must be HH:mm'),
  sessionDurationMinutes: z.number().int().positive('sessionDurationMinutes must be positive'),
  timezone: z.string().default('Asia/Ho_Chi_Minh'),
});

export const AgendaItemInputSchema = z.object({
  id: z.string().uuid().optional(),
  startTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
  endTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
  activity: z.string().min(1).max(255),
  sortOrder: z.number().int().default(0),
});

export const VendorInputSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(1).max(255),
  phone: z.string().max(30).optional().nullable(),
  email: z.string().email().optional().nullable().or(z.literal('')),
  address: z.string().max(500).optional().nullable(),
  sortOrder: z.number().int().default(0),
});

export const ContributorInputSchema = z.object({
  id: z.string().uuid().optional(),
  userId: z.string().uuid(),
  role: z.string().min(1).max(50),
  responsibility: z.string().optional().nullable(),
});

export const CreateEventSchema = z.object({
  title: z.string().min(1, 'Title is required').max(255),
  description: z.string().optional().nullable(),
  avatarUrl: z.string().url().optional().nullable().or(z.literal('')),
  location: z.string().min(1, 'Location is required').max(500),
  expectedParticipants: z.number().int().positive('expectedParticipants must be greater than 0'),
  sortOrder: z.number().int().default(0),
  recurrenceRule: RecurrenceRuleInputSchema,
  agendaItems: z.array(AgendaItemInputSchema).default([]),
  vendors: z.array(VendorInputSchema).default([]),
  contributors: z.array(ContributorInputSchema).default([]),
});

export class CreateEventDto extends createZodDto(CreateEventSchema) {}

