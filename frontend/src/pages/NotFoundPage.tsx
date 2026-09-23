import { Link } from 'react-router';

export default function NotFoundPage() {
  return (
    <div className="py-20 text-center">
      <h1 className="text-4xl font-bold">404</h1>
      <p className="mt-2 text-muted-foreground">Trang không tồn tại.</p>
      <Link to="/" className="mt-4 inline-block underline">
        Về trang chủ
      </Link>
    </div>
  );
}
