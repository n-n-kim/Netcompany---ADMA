import { Outlet } from 'react-router';
import { AuthHeader } from '@/components/layout/auth/AuthHeader';
export function AuthLayout() {
  return (
    <div className="min-h-screen flex flex-col bg-surface-canvas">
      <AuthHeader />

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <Outlet />
      </main>
    </div>
  );
}
