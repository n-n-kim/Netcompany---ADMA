import { useParams } from 'react-router';
import { ProductDetail } from '@/features/products';

export default function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  if (!id) return null;
  return <ProductDetail id={id} />;
}
