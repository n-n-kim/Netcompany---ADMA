import { useNavigate } from 'react-router';
import { Button } from '@/components/ui/button';
import { ProductList } from '@/features/products';

export default function ProductListPage() {
  const navigate = useNavigate();
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Sản phẩm</h1>
        <Button onClick={() => navigate('/products/new')}>Thêm sản phẩm</Button>
      </div>
      <ProductList />
    </div>
  );
}
