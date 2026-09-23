import type { ProductFilters } from '../types';

export const productKeys = {
  all: ['products'] as const,
  list: (params?: ProductFilters) => ['products', 'list', params] as const,
  detail: (id: string) => ['products', 'detail', id] as const,
};
