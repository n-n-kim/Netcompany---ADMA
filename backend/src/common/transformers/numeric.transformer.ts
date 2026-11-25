import type { ValueTransformer } from 'typeorm';

/** Postgres numeric/bigint come back as strings: expose them as numbers. */
export const numericTransformer: ValueTransformer = {
  to: (value?: number | null) => value,
  from: (value?: string | null) => (value == null ? value : Number(value)),
};
