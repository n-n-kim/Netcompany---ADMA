import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { ClubStatus } from '../../entities/club.entity';

export enum ClubSortBy {
  NAME = 'NAME',
  CODE = 'CODE',
  STATUS = 'STATUS',
  CREATED_AT = 'CREATED_AT',
  UPDATED_AT = 'UPDATED_AT',
}

export enum SortOrder {
  ASC = 'ASC',
  DESC = 'DESC',
}

export const ListClubsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1).catch(1),
  limit: z.coerce.number().int().min(1).max(100).default(10).catch(1),
  search: z.string().trim().optional().catch(''),
  status: z.nativeEnum(ClubStatus).optional().catch(undefined),
  sortBy: z.nativeEnum(ClubSortBy).default(ClubSortBy.CREATED_AT).catch(ClubSortBy.CREATED_AT),
  sortOrder: z.nativeEnum(SortOrder).default(SortOrder.DESC).catch(SortOrder.DESC),
});

export class ListClubsQueryDto extends createZodDto(ListClubsQuerySchema) { }
