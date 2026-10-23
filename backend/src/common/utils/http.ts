import type { Response } from 'express';

/** Gắn header Location cho response 201 (đường dẫn gồm global prefix `api`). */
export function setLocation(res: Response, resource: string, id: string): void {
  res.setHeader('Location', `/api/${resource}/${id}`);
}
