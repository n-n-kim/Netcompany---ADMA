import { Link } from 'react-router';
import { Header } from '@/components/layout/app/Header';
import { AppIcon, AppSwitcher } from '@/components/layout/app/AppNav';
import { useApps } from '@/components/layout/app/apps';

/** Landing page after sign-in: the apps of the role, no navigation bar. */
export default function HomePage() {
  const apps = useApps();

  return (
    <div className="flex min-h-screen flex-col bg-[radial-gradient(ellipse_at_top_left,#E6F4F1_0%,#F4F7FB_45%,#EEF0FA_100%)]">
      <Header leading={<AppSwitcher />} />
      <main className="flex flex-1 items-center justify-center px-6 py-12">
        <div className="flex flex-wrap items-start justify-center gap-x-14 gap-y-12">
          {apps.map((app) => (
            <Link
              key={app.id}
              to={app.items[0].to}
              className="group flex w-48 flex-col items-center gap-4 text-center no-underline"
            >
              <span className="flex size-36 items-center justify-center rounded-[28px] bg-white shadow-[0_4px_16px_rgba(16,54,51,0.08)] transition-all duration-150 group-hover:-translate-y-1 group-hover:shadow-[0_12px_28px_rgba(16,54,51,0.16)]">
                <AppIcon app={app} size="lg" />
              </span>
              <span className="text-[17px] leading-6 font-semibold text-text-primary">{app.name}</span>
            </Link>
          ))}
        </div>
      </main>
    </div>
  );
}
