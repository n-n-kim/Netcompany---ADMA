import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { useDebounce } from '@/hooks/useDebounce';
import { useProducts } from '../api/useProducts';

export function useProductFilters() {
  const [searchParams] = useSearchParams();
  const [keyword, setKeyword] = useState(searchParams.get('q') ?? '');
  const debounced = useDebounce(keyword);

  const query = useProducts({
    q: debounced || undefined,
    category: searchParams.get('category') ?? undefined,
  });

  return { keyword, setKeyword, ...query };
}
