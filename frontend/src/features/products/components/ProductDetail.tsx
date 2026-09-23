import { useProduct } from '../api/useProducts';

export function ProductDetail({ id }: { id: string }) {
  const { data, isLoading, isError } = useProduct(id);
  if (isLoading) return <p>Đang tải...</p>;
  if (isError || !data) return <p className="text-destructive">Không tìm thấy sản phẩm.</p>;

  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-bold">{data.name}</h1>
      <p className="text-muted-foreground">
        {data.price.toLocaleString('vi-VN')} ₫ · {data.category}
      </p>
    </div>
  );
}
