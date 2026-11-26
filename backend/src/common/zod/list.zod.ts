import { z } from 'zod';
import { FindOptionsWhere, In, ObjectLiteral } from 'typeorm';

/** createdAt / updatedAt filters every list schema has. */
export const timestampFilterShape = {
  createdAt: z.iso.datetime({ offset: true }).optional(),
  updatedAt: z.iso.datetime({ offset: true }).optional(),
};

/**
 * Collects list filters into a TypeORM `where` (rule 4 of AGENTS.md):
 * - `ids` -> id IN (...)
 * - keys in `idLists` -> column IN (...) (uuid lists)
 * - every other key in `equals` -> column = value (checked with !== undefined, falsy values allowed)
 * - createdAt / updatedAt -> Date
 */
export function buildWhere<T extends ObjectLiteral>(
  query: Record<string, unknown>,
  options: { idLists?: string[]; equals?: string[] },
): FindOptionsWhere<T> {
  const where: Record<string, unknown> = {};
  if (Array.isArray(query.ids)) where.id = In(query.ids);
  for (const key of options.idLists ?? []) {
    if (Array.isArray(query[key])) where[key] = In(query[key] as unknown[]);
  }
  for (const key of options.equals ?? []) {
    if (query[key] !== undefined) where[key] = query[key];
  }
  if (typeof query.createdAt === 'string') where.createdAt = new Date(query.createdAt);
  if (typeof query.updatedAt === 'string') where.updatedAt = new Date(query.updatedAt);
  return where as FindOptionsWhere<T>;
}

/** Postgres unique violation. */
export function isUniqueViolation(error: unknown): boolean {
  return (error as { code?: string })?.code === '23505';
}

/** Postgres FK / RESTRICT violation (row still referenced). */
export function isInUseViolation(error: unknown): boolean {
  return ['23503', '23001'].includes((error as { code?: string })?.code ?? '');
}
