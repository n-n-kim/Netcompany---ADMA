import { Outlet } from 'react-router';
import { Header } from '@/components/layout/app/Header';
import { AppSwitcher, TopNav } from '@/components/layout/app/AppNav';

/** App pages: the navigation of the current app sits in the header (no sidebar). */
export function AppLayout() {
  return (
    <div className="flex h-screen flex-col overflow-hidden bg-surface-canvas">
      <Header
        leading={
          <div className="flex h-full min-w-0 items-center gap-4">
            <AppSwitcher />
            <span className="h-6 w-px shrink-0 bg-border-default" />
            <TopNav />
          </div>
        }
      />
      <main className="flex-1 overflow-y-auto p-6">
        <Outlet />
      </main>
    </div>
  );
}
