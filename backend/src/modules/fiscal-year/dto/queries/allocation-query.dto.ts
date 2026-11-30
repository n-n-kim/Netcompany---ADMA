import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { paginationQueryShape } from 'src/common/zod/pagination.zod';

/** Budget allocation of a fiscal year: page of the approved records. */
export const allocationQuerySchema = z.object({ ...paginationQueryShape });
export type AllocationQuery = z.infer<typeof allocationQuerySchema>;
export class AllocationQueryDto extends createZodDto(allocationQuerySchema) {}
