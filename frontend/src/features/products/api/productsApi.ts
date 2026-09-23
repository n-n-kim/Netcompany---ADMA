import { http } from '@/lib/axios';
import type { Product, CreateProductInput, ProductFilters } from '../types';

export const productsApi = {
  getAll: (params?: ProductFilters) =>
    http.get<Product[]>('/products', { params }).then((r) => r.data),
  getById: (id: string) => http.get<Product>(`/products/${id}`).then((r) => r.data),
  create: (payload: CreateProductInput) =>
    http.post<Product>('/products', payload).then((r) => r.data),
};
