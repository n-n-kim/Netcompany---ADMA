import { useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router';
import { Check, House } from 'lucide-react';
import { cn } from '@/lib/utils';
import { appForPath, useApps, type AppModule } from './apps';

/** Coloured tile of an app: small in menus, large on the home page. */
export function AppIcon({ app, size = 'sm' }: { app: AppModule; size?: 'sm' | 'lg' }) {
  const Icon = app.icon;
  return (
    <span className="flex shrink-0 items-center justify-center">
      <Icon size={size === 'lg' ? 88 : 24} />
    </span>
  );
}

/** The app of the current page (none on home / account pages). */
export function useCurrentApp(): AppModule | undefined {
  const apps = useApps();
  const { pathname } = useLocation();
  return appForPath(apps, pathname);
}

/** "Netcompany" in the header: opens a menu to go home or switch app. */
export function AppSwitcher() {
  const apps = useApps();
  const current = useCurrentApp();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const go = (to: string) => {
    setOpen(false);
    navigate(to);
  };
  return (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex h-10 items-center gap-2.5 rounded-md pr-3 pl-1 text-left hover:bg-surface-canvas"
      >
        <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-pine-800 text-sm font-bold text-white">
          N
        </span>
        <span className="text-[15px] leading-5 font-bold tracking-[-0.01em] text-text-primary">Netcompany</span>
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute top-[calc(100%+6px)] left-0 z-50 w-64 rounded-md border border-border-default bg-white p-1 shadow-[0_4px_12px_rgba(16,54,51,0.12),0_1px_3px_rgba(16,54,51,0.08)]">
            <button
              type="button"
              onClick={() => go('/')}
              className="flex w-full items-center gap-2.5 rounded px-2.5 py-2 text-[13px] font-medium text-text-secondary hover:bg-surface-canvas"
            >
              <span className="flex size-6 items-center justify-center rounded-md bg-[#EDF2F7] text-[#164844]">
                <House size={14} />
              </span>
              <span className="flex-1 text-left">Home</span>
              {!current && <Check size={14} className="text-[#164844]" />}
            </button>
            <div className="my-1 border-t border-border-subtle" />
            {apps.map((app) => (
              <button
                key={app.id}
                type="button"
                onClick={() => go(app.items[0].to)}
                className={cn(
                  'flex w-full items-center gap-2.5 rounded px-2.5 py-2 text-left text-[13px] font-medium hover:bg-surface-canvas',
                  app.id === current?.id ? 'text-text-primary' : 'text-text-secondary',
                )}
              >
                <AppIcon app={app} />
                <span className="flex-1">{app.name}</span>
                {app.id === current?.id && <Check size={14} className="text-[#164844]" />}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/** The pages of the current app, in the header. */
export function TopNav() {
  const current = useCurrentApp();
  if (!current) return null;
  return (
    <nav className="flex h-full min-w-0 items-stretch overflow-x-auto [scrollbar-width:none]">
      {current.items.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/planning/budget'}
            className={({ isActive }) =>
              cn(
                'flex h-full shrink-0 items-center gap-2 px-4 whitespace-nowrap no-underline transition-colors',
                isActive
                  ? 'text-[14.5px] font-bold text-[#164844]'
                  : 'text-[13px] font-medium text-text-secondary hover:text-[#164844]',
              )
            }
          >
            {({ isActive }) => (
              <>
                <Icon size={isActive ? 17 : 15} strokeWidth={isActive ? 2.5 : 2} className="shrink-0" />
                {item.label}
              </>
            )}
          </NavLink>
        );
      })}
    </nav>
  );
}
