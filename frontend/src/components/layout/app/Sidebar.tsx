import { useState } from 'react';
import { NavLink, useLocation } from 'react-router';
import { cn } from '@/lib/utils';
import {
  LayoutGrid,
  CalendarDays,
  ClipboardCheck,
  CheckCircle,
  RefreshCcw,
  Receipt,
  BarChart3,
  ChevronDown,
  FilePlus2,
  ListChecks,
  CircleDollarSign,
  Settings2,
} from 'lucide-react';
import { useAuthStore } from '@/stores/useAuthStore';

/* â”€â”€ Types â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
interface NavItem {
  label: string;
  to: string;
  icon: React.ReactNode;
  badge?: number;
}

interface NavSection {
  section: string;
  items: NavItem[];
}

/* â”€â”€ Navigation config â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
const BASE_NAV: NavSection[] = [
  {
    section: '',
    items: [
      { label: 'Overview', to: '/', icon: <LayoutGrid size={16} /> },
    ],
  },
  {
    section: 'Budget Planning',
    items: [
      { label: 'Planning Overview', to: '/planning', icon: <BarChart3 size={16} /> },
      { label: 'Fiscal Year Config', to: '/planning/fiscal-year-config', icon: <Settings2 size={16} /> },
      { label: 'Create Budget Plan', to: '/planning/new', icon: <ClipboardCheck size={16} /> },
    ],
  },
  {
    section: 'Event Operation',
    items: [
      { label: 'Events', to: '/events', icon: <CalendarDays size={16} /> },
    ],
  },
  {
    section: 'Budget Review',
    items: [
      { label: 'Approval Queue', to: '/approval-queue', icon: <ClipboardCheck size={16} /> },
      { label: 'Approved Plans', to: '/approved-plans', icon: <CheckCircle size={16} /> },
      { label: 'Change Requests', to: '/change-requests', icon: <RefreshCcw size={16} /> },
    ],
  },
  {
    section: 'Expense Tracking',
    items: [],
  },
  {
    section: 'Reporting',
    items: [
      { label: 'Reports', to: '/reports', icon: <BarChart3 size={16} /> },
    ],
  },
];

/* â”€â”€ Nav item component â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
function NavItemLink({ item, onClose }: { item: NavItem; onClose?: () => void }) {
  return (
    <NavLink
      to={item.to}
      end={item.to === '/'}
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

/* â”€â”€ Section component â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
function NavSectionGroup({ group, onClose }: { group: NavSection; onClose?: () => void }) {
  const location = useLocation();
  const hasMultiple = group.items.length > 1;

  // Náº¿u cÃ³ nhiá»u item, máº·c Ä‘á»‹nh má»Ÿ náº¿u cÃ³ item Ä‘ang active
  const hasActiveChild = group.items.some((item) =>
    item.to === '/'
      ? location.pathname === '/'
      : location.pathname.startsWith(item.to),
  );

  const [isOpen, setIsOpen] = useState(hasActiveChild || !hasMultiple);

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

          {/* Chá»‰ hiá»‡n chevron khi cÃ³ nhiá»u hÆ¡n 1 item */}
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

      {/* Nav items â€” luÃ´n hiá»‡n náº¿u 1 item, toggle náº¿u nhiá»u item */}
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

/* â”€â”€ Sidebar props â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

/* â”€â”€ Sidebar component â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
export function Sidebar({ isOpen, onClose }: SidebarProps) {
  return (
    <aside
      className={cn(
        // Desktop: luÃ´n hiá»ƒn thá»‹ dáº¡ng static
        'hidden md:flex w-[260px] min-w-[260px] flex-col h-screen sticky top-0 overflow-y-auto overflow-x-hidden z-30 bg-white border-r border-border-default',
      )}
    >
      <SidebarContent onClose={onClose} />
    </aside>
  );
}

/* â”€â”€ Mobile drawer â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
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

/* â”€â”€ Shared sidebar content â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
function SidebarContent({ onClose }: { onClose?: () => void }) {
  const role = useAuthStore((state) => state.user?.roleName);
  const expenseItems: NavItem[] = role === 'FINANCIAL_CONTROLLER'
    ? [
        { label: 'Expense Control Center', to: '/expenses', icon: <Receipt size={16} /> },
        { label: 'Pending Review', to: '/expenses/review', icon: <ListChecks size={16} /> },
        { label: 'All Invoices', to: '/expenses/invoices', icon: <ClipboardCheck size={16} /> },
        { label: 'Unplanned Expenses', to: '/expenses/unplanned', icon: <CircleDollarSign size={16} /> },
      ]
    : role === 'CHAIRMAN'
      ? [
          { label: 'Expense Overview', to: '/expenses', icon: <Receipt size={16} /> },
          { label: 'Club Spending', to: '/expenses/invoices', icon: <CircleDollarSign size={16} /> },
          { label: 'Expense Reports', to: '/reports', icon: <BarChart3 size={16} /> },
        ]
      : [
          { label: role === 'CONTRIBUTOR' ? 'My Invoices' : 'Expense Overview', to: '/expenses', icon: <Receipt size={16} /> },
          { label: 'Record Expense', to: '/expenses/new', icon: <FilePlus2 size={16} /> },
        ];
  const canViewReports = ['CHAIRMAN', 'FINANCIAL_CONTROLLER', 'CLUB_OWNER'].includes(role ?? '');
  const navigation = BASE_NAV
    .map((group) => group.section === 'Expense Tracking' ? { ...group, items: expenseItems } : group)
    .filter((group) => group.section !== 'Reporting' || canViewReports);
  return (
    <>
      {/* â”€â”€ Logo â”€â”€ */}
      <div className="h-14 flex items-center gap-2.5 px-4 border-b border-border-default shrink-0">
        <div className="size-8 rounded-md bg-pine-800 flex items-center justify-center text-white text-sm font-bold shrink-0">
          N
        </div>
        <span className="text-text-primary text-base font-bold tracking-[-0.01em]">
          Netcompany
        </span>
      </div>

      {/* â”€â”€ Navigation â”€â”€ */}
      <nav className="flex-1 p-2 flex flex-col">
        {navigation.map((group, gi) => (
          <NavSectionGroup key={gi} group={group} onClose={onClose} />
        ))}
      </nav>
    </>
  );
}

