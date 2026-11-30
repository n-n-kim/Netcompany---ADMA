import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Bell, ChevronDown, KeyRound, LogOut, User, Menu } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/useAuthStore';
import { useLogout } from '@/features/auth';

/* ── Helpers ─────────────────────────────────────────── */
function getInitials(name: string) {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

/* ── Dropdown item ───────────────────────────────────── */
interface DropdownItemProps {
  icon: React.ReactNode;
  label: string;
  onClick?: () => void;
  danger?: boolean;
}

function DropdownItem({ icon, label, onClick, danger }: DropdownItemProps) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'w-full flex items-center gap-2 px-2.5 py-2 rounded-[4px]',
        'text-[13px] text-left transition-colors duration-100 bg-transparent border-none cursor-pointer',
        danger
          ? 'text-priority-high hover:bg-priority-high-bg'
          : 'text-text-secondary hover:bg-surface-canvas',
      )}
    >
      {icon}
      {label}
    </button>
  );
}

/* ── Props ───────────────────────────────────────────── */
interface HeaderProps {
  /** mobile sidebar toggle; omitted on pages without a sidebar (home) */
  onMenuToggle?: () => void;
  /** shown on the left (the home page puts the logo there) */
  leading?: React.ReactNode;
}

/* ── Component ───────────────────────────────────────── */
export function Header({ onMenuToggle, leading }: HeaderProps) {
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const { signOut, isPending: signingOut } = useLogout();
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const notifCount = 3;


  const displayName = user?.name ?? 'Guest';
  const displayRole = user?.roleName ?? (user?.role === 'ADMIN' ? 'Administrator' : 'Club Member');

  return (
    <header className="h-14 min-h-14 bg-white border-b border-border-default flex items-center px-4 gap-3 sticky top-0 z-20 shrink-0">

      {/* ── Hamburger — mobile only ── */}
      {onMenuToggle && (
      <button
        onClick={onMenuToggle}
        className={cn(
          'md:hidden size-9 rounded-md flex items-center justify-center shrink-0',
          'bg-transparent border border-border-default text-text-secondary',
          'transition-all duration-150 cursor-pointer',
          'hover:bg-surface-canvas hover:border-primary hover:text-primary',
        )}
        aria-label="Toggle sidebar"
      >
        <Menu size={18} />
      </button>
      )}
      {leading}

      {/* ── Spacer ── */}
      <div className="flex-1" />

      {/* ── Notification Bell ── */}
      <button
        className={cn(
          'relative size-9 rounded-md flex items-center justify-center shrink-0',
          'bg-transparent border border-border-default text-text-secondary',
          'transition-all duration-150 cursor-pointer',
          'hover:bg-surface-canvas hover:border-primary',
        )}
      >
        <Bell size={15} />
        {notifCount > 0 && (
          <span className="absolute top-[5px] right-[5px] size-2 rounded-full bg-priority-high border-[1.5px] border-white" />
        )}
      </button>

      {/* ── User Menu ── */}
      <div className="relative shrink-0">
        <button
          onClick={() => setIsUserMenuOpen((v) => !v)}
          className={cn(
            'flex items-center gap-2 h-9 pl-1 pr-2.5 rounded-md',
            'bg-transparent border border-border-default',
            'transition-all duration-150 cursor-pointer',
            'hover:bg-surface-canvas hover:border-primary',
          )}
        >
          {/* Avatar */}
          <div className="size-7 rounded-full bg-primary flex items-center justify-center text-white text-[11px] font-bold shrink-0">
            {getInitials(displayName)}
          </div>

          {/* Name + Role — hidden on mobile */}
          <div className="hidden sm:block text-left">
            <p className="text-[12px] font-semibold text-text-primary leading-4">
              {displayName}
            </p>
            <p className="text-[11px] text-text-muted leading-[14px]">
              {displayRole}
            </p>
          </div>

          <ChevronDown
            size={12}
            className={cn(
              'hidden sm:block text-text-muted transition-transform duration-150',
              isUserMenuOpen && 'rotate-180',
            )}
          />
        </button>

        {/* Dropdown */}
        {isUserMenuOpen && (
          <>
            <div
              className="fixed inset-0 z-40"
              onClick={() => setIsUserMenuOpen(false)}
            />
            <div
              className={cn(
                'absolute right-0 top-[calc(100%+6px)] min-w-[180px]',
                'bg-white border border-border-default rounded-md p-1 z-50 overflow-hidden',
                'shadow-[0_4px_12px_rgba(16,54,51,0.12),0_1px_3px_rgba(16,54,51,0.08)]',
              )}
            >
              <div className="px-3 pt-2.5 pb-2 border-b border-border-subtle mb-1">
                <p className="text-[13px] font-semibold text-text-primary">{displayName}</p>
                <p className="text-[12px] text-text-muted mt-0.5">{displayRole}</p>
              </div>

              <DropdownItem icon={<User size={14} />} label="Profile Settings" />
              <DropdownItem
                icon={<KeyRound size={14} />}
                label="Account Security"
                onClick={() => {
                  navigate('/account/security');
                  setIsUserMenuOpen(false);
                }}
              />

              <div className="mt-0.5 pt-0.5 border-t border-border-subtle">
                <DropdownItem
                  icon={<LogOut size={14} />}
                  label="Sign Out"
                  danger
                  onClick={() => {
                    if (!signingOut) signOut();
                    setIsUserMenuOpen(false);
                  }}
                />
              </div>
            </div>
          </>
        )}
      </div>
    </header>
  );
}
