import { Link } from 'react-router';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useProductFilters } from '../hooks/useProductFilters';

export function ProductList() {
  const { keyword, setKeyword, data, isLoading, isError } = useProductFilters();

  return (
    <div className="space-y-6">
      <Input
        placeholder="Tìm sản phẩm..."
        value={keyword}
        onChange={(e) => setKeyword(e.target.value)}
        className="max-w-sm"
      />

      {isLoading && <p>Đang tải...</p>}
      {isError && <p className="text-destructive">Không tải được dữ liệu.</p>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data?.map((p) => (
          <Link key={p.id} to={`/products/${p.id}`}>
            <Card className="transition-colors hover:bg-muted/50">
              <CardHeader>
                <CardTitle>{p.name}</CardTitle>
              </CardHeader>
              <CardContent className="text-muted-foreground">
                {p.price.toLocaleString('vi-VN')} ₫ · {p.category}
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
