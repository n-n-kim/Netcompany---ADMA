export interface Product {
  id: string;
  name: string;
  price: number;
  category: string;
}

export type CreateProductInput = Omit<Product, 'id'>;

export interface ProductFilters {
  q?: string;
  category?: string;
}
