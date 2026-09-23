import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { productsApi } from './productsApi';
import { productKeys } from './productKeys';
import type { ProductFilters } from '../types';

export const useProducts = (params?: ProductFilters) =>
  useQuery({
    queryKey: productKeys.list(params),
    queryFn: () => productsApi.getAll(params),
  });

export const useProduct = (id: string) =>
  useQuery({
    queryKey: productKeys.detail(id),
    queryFn: () => productsApi.getById(id),
  });

export const useCreateProduct = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: productsApi.create,
    onSuccess: () => qc.invalidateQueries({ queryKey: productKeys.all }),
  });
};
