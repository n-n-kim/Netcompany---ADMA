import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { useAuthStore } from '@/stores/useAuthStore';

export function Navbar() {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);

  return (
    <header className="border-b">
      <nav className="container mx-auto flex h-14 items-center gap-6 px-4">
        <Link to="/" className="font-semibold">
          My App
        </Link>
        <Link to="/products" className="text-sm text-muted-foreground hover:text-foreground">
          Products
        </Link>
        <div className="ml-auto">
          {user ? (
            <Button variant="outline" size="sm" onClick={logout}>
              Đăng xuất ({user.name})
            </Button>
          ) : (
            <Link to="/login" className="text-sm">
              Đăng nhập
            </Link>
          )}
        </div>
      </nav>
    </header>
  );
}
