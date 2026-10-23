import { z } from 'zod';

/** page/limit cho mọi API list. Trả về qua BaseRepository.findWithPagination. */
export const paginationQueryShape = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(10),
};
