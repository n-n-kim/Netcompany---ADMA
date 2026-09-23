import { useLocation, useNavigate } from 'react-router';
import { Button } from '@/components/ui/button';
import { useAuthStore } from '@/stores/useAuthStore';

export default function LoginPage() {
  const setAuth = useAuthStore((s) => s.setAuth);
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: { pathname: string } } | null)?.from?.pathname ?? '/';

  // TODO: thay bằng form đăng nhập thật (react-hook-form + zod + API)
  const handleFakeLogin = () => {
    setAuth({ id: '1', name: 'Dev User', role: 'admin' }, 'fake-token');
    navigate(from, { replace: true });
  };

  return (
    <div className="mx-auto max-w-sm space-y-4 py-20 text-center">
      <h1 className="text-2xl font-bold">Đăng nhập</h1>
      <Button onClick={handleFakeLogin} className="w-full">
        Đăng nhập thử (dev)
      </Button>
    </div>
  );
}
