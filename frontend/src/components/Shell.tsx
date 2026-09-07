import { useState, useRef, useEffect, type ReactNode } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { ROLES, type Role } from '../data/mock';
import { ToastContainer } from './ui';

// ─── Minimal SVG icons ────────────────────────────────────────────────────────
const Icon = ({ d, size = 16 }: { d: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);

const ICONS: Record<string, string> = {
  dashboard: 'M2 2h5v5H2zm7 0h5v5H9zM2 9h5v5H2zm7 0h5v5H9z',
  plans: 'M3 2h10a1 1 0 011 1v10a1 1 0 01-1 1H3a1 1 0 01-1-1V3a1 1 0 011-1zm2 3h6M5 8h6M5 11h4',
  adjustments: 'M8 2v12M4 6l4-4 4 4M4 10l4 4 4-4',
  settings: 'M8 10a2 2 0 100-4 2 2 0 000 4zM8 2v1M8 13v1M2 8h1M13 8h1M3.5 3.5l.7.7M11.8 11.8l.7.7M3.5 12.5l.7-.7M11.8 4.2l.7-.7',
  categories: 'M2 4h4v4H2zM10 4h4v4h-4zM2 10h4v4H2zM10 10h4v4h-4z',
  catalogue: 'M4 2h8a1 1 0 011 1v10a1 1 0 01-1 1H4a1 1 0 01-1-1V3a1 1 0 011-1zm2 3h4M6 8h4M6 11h2',
  events: 'M3 3h10a1 1 0 011 1v9a1 1 0 01-1 1H3a1 1 0 01-1-1V4a1 1 0 011-1zm0 3h10M5 1v2M11 1v2',
  review: 'M2 8l4 4 8-8',
  expenses: 'M3 3h10l-1 10H4zm2 0V2a1 1 0 011-1h4a1 1 0 011 1v1',
  overview: 'M2 12l4-5 3 3 3-4 2 3',
  reports: 'M2 14V6l4-4h8v12H2zm4-8V2l4 4H6z',
  clubs: 'M8 2a3 3 0 100 6 3 3 0 000-6zM3 14c0-2.8 2.2-5 5-5s5 2.2 5 5',
  users: 'M5 7a2 2 0 100-4 2 2 0 000 4zM1 14c0-2.2 1.8-4 4-4h2M11 10a2 2 0 100-4 2 2 0 000 4zM9 14c0-1.1.9-2 2-2h2a2 2 0 012 2',
  roles: 'M8 2l1.5 3.5 3.5.5-2.5 2.5.5 3.5L8 10.5 5 12l.5-3.5L3 6l3.5-.5z',
  parameters: 'M3 5h10M3 8h10M3 11h6',
  log: 'M2 3h12v10H2zM5 6h6M5 9h4',
};

// ─── Nav Items ────────────────────────────────────────────────────────────────
interface NavItem {
  label: string;
  path: string;
  icon: string;
  roles: Role[];
}

const NAV_GROUPS: { group: string; items: NavItem[] }[] = [
  {
    group: '',
    items: [
      { label: 'Dashboard', path: '/dashboard', icon: 'dashboard', roles: ['system_admin', 'chairman', 'financial_controller', 'club_owner', 'contributor'] },
    ],
  },
  {
    group: 'Budget',
    items: [
      { label: 'Budget Plans', path: '/budget/plans', icon: 'plans', roles: ['chairman', 'financial_controller', 'club_owner', 'contributor'] },
      { label: 'Adjustments', path: '/budget/adjustments', icon: 'adjustments', roles: ['chairman', 'club_owner', 'contributor'] },
      { label: 'Plan Settings', path: '/budget/settings', icon: 'settings', roles: ['chairman'] },
      { label: 'Categories', path: '/budget/categories', icon: 'categories', roles: ['chairman'] },
      { label: 'Price Catalogue', path: '/budget/price-catalogue', icon: 'catalogue', roles: ['chairman'] },
    ],
  },
  {
    group: 'Operations',
    items: [
      { label: 'Events', path: '/events', icon: 'events', roles: ['chairman', 'financial_controller', 'club_owner', 'contributor'] },
    ],
  },
  {
    group: 'Review',
    items: [
      { label: 'Budget Review', path: '/review/budget-plans', icon: 'review', roles: ['chairman'] },
      { label: 'Adj. Review', path: '/review/adjustments', icon: 'adjustments', roles: ['chairman'] },
    ],
  },
  {
    group: 'Expense',
    items: [
      // Club Owner & Contributor
      { label: 'Expense Overview', path: '/expenses', icon: 'expenses', roles: ['club_owner', 'contributor'] },
      { label: 'My Invoices', path: '/expenses/my-invoices', icon: 'plans', roles: ['club_owner', 'contributor'] },
      { label: 'Record Expense', path: '/expenses/new', icon: 'catalogue', roles: ['club_owner', 'contributor'] },
      // Financial Controller
      { label: 'Control Center', path: '/expenses/control-center', icon: 'overview', roles: ['financial_controller'] },
      { label: 'Pending Review', path: '/expenses/pending', icon: 'review', roles: ['financial_controller'] },
      { label: 'All Invoices', path: '/expenses/all-invoices', icon: 'plans', roles: ['financial_controller'] },
      { label: 'Unplanned Expenses', path: '/expenses/unplanned', icon: 'adjustments', roles: ['financial_controller'] },
      // Chairman
      { label: 'Expense Overview', path: '/expenses/overview', icon: 'expenses', roles: ['chairman'] },
      { label: 'Club Spending', path: '/expenses/overview', icon: 'clubs', roles: ['chairman'] },
      { label: 'Expense Reports', path: '/expenses/reports', icon: 'reports', roles: ['chairman'] },
    ],
  },
  {
    group: 'Reports',
    items: [
      { label: 'Reporting', path: '/reports', icon: 'reports', roles: ['chairman', 'financial_controller', 'club_owner'] },
    ],
  },
  {
    group: 'Administration',
    items: [
      { label: 'Clubs', path: '/admin/clubs', icon: 'clubs', roles: ['system_admin'] },
      { label: 'Users', path: '/admin/users', icon: 'users', roles: ['system_admin'] },
      { label: 'Roles', path: '/admin/roles', icon: 'roles', roles: ['system_admin'] },
      { label: 'Parameters', path: '/admin/parameters', icon: 'parameters', roles: ['system_admin'] },
      { label: 'Action Log', path: '/admin/action-log', icon: 'log', roles: ['system_admin'] },
    ],
  },
];

// ─── Sidebar ──────────────────────────────────────────────────────────────────
function Sidebar({ collapsed }: { collapsed: boolean }) {
  const { state } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const role = state.role;

  return (
    <aside
      className="fixed left-0 top-16 bottom-0 bg-white border-r border-gray-200 flex flex-col overflow-y-auto z-30 transition-all duration-200"
      style={{ width: collapsed ? 48 : 224 }}
    >
      {NAV_GROUPS.map(group => {
        const visible = group.items.filter(item => item.roles.includes(role));
        if (visible.length === 0) return null;
        return (
          <div key={group.group || 'main'} className="mt-1">
            {group.group && !collapsed && (
              <p className="px-4 pt-3 pb-1 text-[10px] font-semibold text-slate-400 uppercase tracking-widest">{group.group}</p>
            )}
            {group.group && collapsed && <div className="mx-3 my-1 border-t border-gray-100" />}
            {visible.map(item => {
              const active = location.pathname === item.path || (item.path !== '/dashboard' && item.path !== '/expenses/overview' && location.pathname.startsWith(item.path + '/')) || (item.path === '/expenses/overview' && (location.pathname === '/expenses/overview' || location.pathname.startsWith('/expenses/clubs/')));
              return (
                <button
                  key={item.label}
                  onClick={() => navigate(item.path)}
                  title={collapsed ? item.label : undefined}
                  className={`w-full flex items-center gap-2.5 py-2 text-sm transition-colors relative text-left ${collapsed ? 'px-3 justify-center' : 'px-3'} ${active ? 'bg-slate-100 text-slate-900 font-medium' : 'text-slate-500 hover:bg-gray-50 hover:text-slate-700'}`}
                >
                  {active && <span className="absolute left-0 top-1 bottom-1 w-0.5 bg-blue-600 rounded-r" />}
                  <span className={`flex-shrink-0 ${active ? 'text-blue-600' : ''}`}>
                    <Icon d={ICONS[item.icon] ?? ICONS.plans} />
                  </span>
                  {!collapsed && <span className="truncate text-[13px]">{item.label}</span>}
                </button>
              );
            })}
          </div>
        );
      })}
      <div className="h-4" />
    </aside>
  );
}

// ─── Header ───────────────────────────────────────────────────────────────────
function Header({ onToggleSidebar }: { onToggleSidebar: () => void }) {
  const { state, currentUser, toast } = useApp();
  const { signOut } = useAuth();
  const [signingOut, setSigningOut] = useState(false);
  const logout = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try { await signOut(); navigate('/login', { replace: true }); }
    catch { toast('Unable to sign out. Please check your connection and try again.', 'error'); setSigningOut(false); }
  };
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setProfileOpen(false);
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  return (
    <header className="fixed top-0 left-0 right-0 h-14 bg-white border-b border-gray-200 flex items-center px-4 gap-3 z-40">
      {/* Sidebar toggle */}
      <button onClick={onToggleSidebar} className="text-slate-400 hover:text-slate-700 w-7 h-7 flex items-center justify-center rounded hover:bg-gray-100 transition-colors flex-shrink-0">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
          <path d="M2 4h12M2 8h12M2 12h12" />
        </svg>
      </button>

      {/* Logo */}
      <button onClick={() => navigate('/dashboard')} className="flex items-center gap-2 mr-3 flex-shrink-0">
        <div className="w-7 h-7 bg-slate-800 rounded flex items-center justify-center text-white font-bold text-xs tracking-tight">AD</div>
        <span className="font-semibold text-slate-800 text-sm tracking-tight">ADMA</span>
      </button>

      {/* Planning cycle */}
      <div className="flex items-center gap-1.5 px-2.5 py-1 border border-gray-200 rounded text-xs text-slate-500 bg-gray-50">
        <span>FY 2026</span>
        <span className="text-gray-300">·</span>
        <span className="text-slate-400">Closed</span>
      </div>

      <div className="flex-1" />

      {/* Role supplied by the signed-in account */}
      <div className="flex items-center gap-2">
        <span className="px-2 py-1 rounded text-xs text-slate-600 font-medium bg-slate-50">{ROLES.find(role => role.value === state.role)?.label}</span>
      </div>

      {/* Notification bell */}
      <div className="relative" ref={notifRef}>
        <button
          onClick={() => setNotifOpen(o => !o)}
          className="relative w-8 h-8 flex items-center justify-center rounded hover:bg-gray-100 text-slate-400 hover:text-slate-600 transition-colors"
        >
          <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M8 2a5 5 0 00-5 5v2l-1.5 2.5h13L13 9V7a5 5 0 00-5-5zM6.5 13.5a1.5 1.5 0 003 0" />
          </svg>
          <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 bg-blue-500 rounded-full" />
        </button>
        {notifOpen && (
          <div className="absolute right-0 top-full mt-1.5 w-72 bg-white border border-gray-200 rounded shadow-lg z-50">
            <div className="px-4 py-2.5 border-b border-gray-100">
              <p className="text-xs font-semibold text-slate-700">Notifications</p>
            </div>
            <div className="divide-y divide-gray-50">
              {[
                { text: 'INV-2026-031 submitted by Sarah Lee', time: '9 min ago' },
                { text: 'ADJ-2026-001 awaiting review', time: '2 hrs ago' },
                { text: 'Gaming Club Ad Hoc plan submitted', time: '3 days ago' },
              ].map((n, i) => (
                <div key={i} className="px-4 py-2.5 flex gap-2.5 hover:bg-gray-50 cursor-pointer">
                  <span className="w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0 bg-blue-500" />
                  <div>
                    <p className="text-xs text-slate-700">{n.text}</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">{n.time}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* User menu */}
      <div className="relative" ref={profileRef}>
        <button
          onClick={() => setProfileOpen(o => !o)}
          className="flex items-center gap-2 pl-2 pr-1 py-1 rounded hover:bg-gray-100 transition-colors"
        >
          <div className="w-7 h-7 bg-slate-700 rounded-full flex items-center justify-center text-white text-[10px] font-semibold flex-shrink-0">
            {currentUser.name.split(' ').map(n => n[0]).join('').substring(0, 2)}
          </div>
          <div className="text-left hidden lg:block">
            <p className="text-xs font-semibold text-slate-800 leading-tight">{currentUser.name}</p>
            <p className="text-[10px] text-slate-400 leading-tight">{ROLES.find(r => r.value === state.role)?.label}</p>
          </div>
          <svg className="text-slate-400 ml-0.5" width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            <path d="M3 4.5l3 3 3-3" />
          </svg>
        </button>
        {profileOpen && (
          <div className="absolute right-0 top-full mt-1.5 w-40 bg-white border border-gray-200 rounded shadow-lg z-50">
            <p className="px-4 py-2 text-xs text-slate-500 break-words">{currentUser.email}</p>
            <button onClick={() => void logout()} disabled={signingOut} className="w-full text-left px-4 py-2 text-xs text-slate-600 hover:bg-gray-50 rounded-b disabled:opacity-50">{signingOut ? 'Signing out…' : 'Sign Out'}</button>
          </div>
        )}
      </div>
    </header>
  );
}

// ─── App Shell ────────────────────────────────────────────────────────────────
export function AppShell({ children }: { children: ReactNode }) {
  const { state, dispatch } = useApp();
  const collapsed = state.sidebarCollapsed;
  const sidebarW = collapsed ? 48 : 224;

  return (
    <div className="min-h-screen bg-slate-50">
      <Header onToggleSidebar={() => dispatch({ type: 'TOGGLE_SIDEBAR' })} />
      <Sidebar collapsed={collapsed} />
      <main
        className="pt-14 min-h-screen transition-all duration-200"
        style={{ paddingLeft: sidebarW }}
      >
        <div className="p-6">{children}</div>
      </main>
      <ToastContainer toasts={state.toasts} onRemove={id => dispatch({ type: 'REMOVE_TOAST', id })} />
    </div>
  );
}
