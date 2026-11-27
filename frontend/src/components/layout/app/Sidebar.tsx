import { useState } from 'react';
import { NavLink, useLocation } from 'react-router';
import { cn } from '@/lib/utils';
import { useRole } from '@/features/auth';
import { useReviewQueue } from '@/features/budget-review';
import type { RoleName } from '@/types/planning';
import {
  LayoutGrid,
  CalendarDays,
  ClipboardCheck,
  CheckCircle,
  RefreshCcw,
  Receipt,
  BarChart3,
  ChevronDown,
  Settings2,
  Truck,
  Users,
} from 'lucide-react';

/* ── Types ───────────────────────────────────────────── */
interface NavItem {
  label: string;
  to: string;
  icon: React.ReactNode;
  /** roles that see the item; omitted = everyone */
  roles?: RoleName[];
  badge?: number;
}

interface NavSection {
  section: string;
  items: NavItem[];
}

const CLUB: RoleName[] = ['CLUB_OWNER', 'CONTRIBUTOR'];
const BOARD: RoleName[] = ['CHAIRMAN', 'FINANCIAL_CONTROLLER'];
const ADMIN: RoleName[] = ['SYSTEM_ADMIN'];

/* ── Navigation config (filtered by role) ───────────────── */
const NAV: NavSection[] = [
  {
    section: 'System Administration',
    items: [{ label: 'Users & Permissions', to: '/admin/users', icon: <Users size={16} />, roles: ADMIN }],
  },
  {
    section: '',
    items: [
      { label: 'Overview', to: '/', icon: <LayoutGrid size={16} /> },
      // Shared by the whole system, not part of one plan
      { label: 'Vendors', to: '/vendors', icon: <Truck size={16} /> },
    ],
  },
  {
    section: 'Budget Planning',
    items: [
      { label: 'Setup Plan', to: '/planning/budget', icon: <ClipboardCheck size={16} />, roles: CLUB },
      { label: 'Fiscal Year Config', to: '/planning/fiscal-year-config', icon: <Settings2 size={16} />, roles: BOARD },
    ],
  },
  {
    section: 'Budget Adjustment',
    items: [{ label: 'Feedback & Adjustment', to: '/planning/feedback', icon: <RefreshCcw size={16} />, roles: CLUB }],
  },
  {
    section: 'Budget Review',
    items: [
      { label: 'Approval Queue', to: '/approval-queue', icon: <ClipboardCheck size={16} />, roles: BOARD },
      { label: 'Submissions', to: '/submissions', icon: <CheckCircle size={16} />, roles: BOARD },
    ],
  },
  { section: 'Event Operation', items: [{ label: 'Events', to: '/events', icon: <CalendarDays size={16} />, roles: CLUB }] },
  {
    section: 'Expense Tracking',
    items: [{ label: 'Expenses', to: '/expenses', icon: <Receipt size={16} />, roles: [...CLUB, ...BOARD] }],
  },
  { section: 'Reporting', items: [{ label: 'Reports', to: '/reports', icon: <BarChart3 size={16} />, roles: [...BOARD, ...CLUB] }] },
];

/** Sections and items the current role may see, with live badges. */
function useNav(): NavSection[] {
  const { role, isReviewer } = useRole();
  const queue = useReviewQueue({}, isReviewer);
  const waiting = isReviewer ? (queue.data?.counts.PENDING ?? 0) + (queue.data?.counts.IN_REVIEW ?? 0) : 0;
  return NAV.map((group) => ({
    ...group,
    items: group.items
      .filter((item) => !item.roles || (role !== null && item.roles.includes(role)))
      .map((item) => (item.to === '/approval-queue' && waiting ? { ...item, badge: waiting } : item)),
  })).filter((group) => group.items.length > 0);
}

/* ── Nav item component ──────────────────────────────── */
function NavItemLink({ item, onClose }: { item: NavItem; onClose?: () => void }) {
  return (
    <NavLink
      to={item.to}
      end={item.to === '/' || item.to === '/planning/budget'}
      onClick={onClose}
      className={({ isActive }) =>
        cn(
          'flex items-center gap-2.5 px-2.5 py-2 rounded-md no-underline',
          'text-[14px] leading-5 font-medium transition-all duration-150',
          isActive
            ? 'bg-[#164844] text-white font-semibold'
            : 'text-text-secondary hover:bg-[#164844]/10 hover:text-[#164844]',
        )
      }
    >
      {({ isActive }) => (
        <>
          <span className={cn('shrink-0 flex items-center', isActive ? 'opacity-100' : 'opacity-60')}>
            {item.icon}
          </span>
          <span className="flex-1">{item.label}</span>
          {item.badge !== undefined && (
            <span
              className={cn(
                'rounded-full text-[11px] font-bold leading-none px-[7px] py-[3px] min-w-5 text-center',
                isActive ? 'bg-white text-[#164844]' : 'bg-pine-800 text-white',
              )}
            >
              {item.badge}
            </span>
          )}
        </>
      )}
    </NavLink>
  );
}

/* ── Section component ───────────────────────────────── */
function NavSectionGroup({ group, onClose }: { group: NavSection; onClose?: () => void }) {
  const location = useLocation();
  const hasMultiple = group.items.length > 1;

  // If multiple items, default open if any active item
  const hasActiveChild = group.items.some((item) =>
    item.to === '/'
      ? location.pathname === '/'
      : location.pathname.startsWith(item.to),
  );

  // A group without a label (Overview, Vendors) has nothing to click on: it is always open.
  const [isOpen, setIsOpen] = useState(hasActiveChild || !hasMultiple || !group.section);

  return (
    <div className="mb-1">
      {/* Section label */}
      {group.section && (
        <div
          onClick={hasMultiple ? () => setIsOpen((v) => !v) : undefined}
          className={cn(
            'flex items-center justify-between px-2 pt-2.5 pb-1 select-none',
            hasMultiple && 'cursor-pointer group',
          )}
        >
          <p className={cn(
            'text-text-muted text-[11px] font-semibold tracking-[0.07em] uppercase transition-colors duration-150',
            hasMultiple && 'group-hover:text-[#164844]',
          )}>
            {group.section}
          </p>

          {/* Only show chevron when more than 1 item */}
          {hasMultiple && (
            <ChevronDown
              size={13}
              className={cn(
                'text-text-muted transition-all duration-200',
                'group-hover:text-[#164844]',
                isOpen ? 'rotate-0' : '-rotate-90',
              )}
            />
          )}
        </div>
      )}

      {/* Nav items — always visible if 1 item, toggleable if multiple items */}
      <div
        className={cn(
          'overflow-hidden transition-all duration-200',
          hasMultiple
            ? isOpen
              ? 'max-h-[500px] opacity-100'
              : 'max-h-0 opacity-0'
            : 'max-h-[500px] opacity-100',
        )}
      >
        {group.items.map((item) => (
          <NavItemLink key={item.to} item={item} onClose={onClose} />
        ))}
      </div>
    </div>
  );
}

/* ── Sidebar props ───────────────────────────────────── */
interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

/* ── Sidebar component ───────────────────────────────── */
export function Sidebar({ isOpen, onClose }: SidebarProps) {
  return (
    <aside
      className={cn(
        // Desktop: always display as static sidebar
        'hidden md:flex w-[260px] min-w-[260px] flex-col h-screen sticky top-0 overflow-y-auto overflow-x-hidden z-30 bg-white border-r border-border-default',
      )}
    >
      <SidebarContent onClose={onClose} />
    </aside>
  );
}

/* ── Mobile drawer ───────────────────────────────────── */
export function MobileSidebar({ isOpen, onClose }: SidebarProps) {
  return (
    <aside
      className={cn(
        'md:hidden fixed inset-y-0 left-0 z-50 w-[260px] flex flex-col',
        'bg-white border-r border-border-default overflow-y-auto',
        'transition-transform duration-300 ease-in-out',
        isOpen ? 'translate-x-0' : '-translate-x-full',
      )}
    >
      <SidebarContent onClose={onClose} />
    </aside>
  );
}

/* ── Shared sidebar content ──────────────────────────── */
function SidebarContent({ onClose }: { onClose?: () => void }) {
  const nav = useNav();
  return (
    <>
      {/* ── Logo ── */}
      <div className="h-14 flex items-center gap-2.5 px-4 border-b border-border-default shrink-0">
        <div className="size-8 rounded-md bg-pine-800 flex items-center justify-center text-white text-sm font-bold shrink-0">
          N
        </div>
        <span className="text-text-primary text-base font-bold tracking-[-0.01em]">
          Netcompany
        </span>
      </div>

      {/* ── Navigation ── */}
      <nav className="flex-1 p-2 flex flex-col">
        {nav.map((group) => (
          <NavSectionGroup key={group.section || 'top'} group={group} onClose={onClose} />
        ))}
      </nav>
    </>
  );
}
