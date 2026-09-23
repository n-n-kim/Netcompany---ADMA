import { useRouteError } from 'react-router';

export default function ErrorPage() {
  const error = useRouteError() as Error | undefined;
  return (
    <div className="py-20 text-center">
      <h1 className="text-2xl font-bold">Đã có lỗi xảy ra</h1>
      <p className="mt-2 text-muted-foreground">{error?.message}</p>
    </div>
  );
}
