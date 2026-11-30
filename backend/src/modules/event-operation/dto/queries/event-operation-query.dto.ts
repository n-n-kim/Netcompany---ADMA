import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { uuidList } from 'src/common/zod/uuid-list.zod';
import { SessionState } from '../../enums/session-state.enum';

export const stateList = z
  .string()
  .transform((s) => s.split(',').map((x) => x.trim()).filter(Boolean))
  .pipe(z.array(z.enum(SessionState)).min(1));

export const eventOperationQuerySchema = z.object({
  fiscalYearId: z.uuid().optional(),
  /** Chairman / FC only; club members always see their own club. */
  clubId: uuidList.optional(),
  state: stateList.optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  /** Event title or club name, case-insensitive. */
  search: z.string().trim().max(100).optional(),
  /** One session only (the session page); counts still cover the whole event. */
  occurrenceId: z.uuid().optional(),
  /** Page of events (with their sessions); without it every event is returned (calendar). */
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  /** what a page counts: events (default) or clubs (every event of the clubs of the page, for the board grouped by club) */
  pageBy: z.enum(['event', 'club']).default('event'),
});
export type EventOperationQuery = z.infer<typeof eventOperationQuerySchema>;
export class EventOperationQueryDto extends createZodDto(eventOperationQuerySchema) {}
