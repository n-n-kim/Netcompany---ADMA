import {
  BarChart3,
  CalendarDays,
  CalendarPlus,
  CheckCircle,
  ClipboardCheck,
  Receipt,
  RefreshCcw,
  Settings2,
  Truck,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { ComponentType } from 'react';
import { useRole } from '@/features/auth';
import { BudgetPlanIcon, EventOperationIcon, ExpenseTrackingIcon, SystemConfigIcon } from './AppIcons';
import type { RoleName } from '@/types/planning';

export interface AppNavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  /** roles that see the item; omitted = everyone */
  roles?: RoleName[];
}

export interface AppModule {
  id: 'budget' | 'operation' | 'expense' | 'system';
  name: string;
  /** illustration (Netcompany greens) */
  icon: ComponentType<{ size?: number }>;
  items: AppNavItem[];
  /** other paths that belong to the app (detail pages not in the menu) */
  paths?: string[];
}

const CLUB: RoleName[] = ['CLUB_OWNER', 'CONTRIBUTOR'];
const BOARD: RoleName[] = ['CHAIRMAN', 'FINANCIAL_CONTROLLER'];
const ADMIN: RoleName[] = ['SYSTEM_ADMIN'];
const MEMBERS: RoleName[] = [...CLUB, ...BOARD];

export const APPS: AppModule[] = [
  {
    id: 'budget',
    name: 'Budget Plan',
    icon: BudgetPlanIcon,
    items: [
      { label: 'Setup Plan', to: '/planning/budget', icon: ClipboardCheck, roles: CLUB },
      { label: 'Feedback & Adjustment', to: '/planning/feedback', icon: RefreshCcw, roles: CLUB },
      { label: 'Approval Queue', to: '/approval-queue', icon: ClipboardCheck, roles: BOARD },
      { label: 'Submissions', to: '/submissions', icon: CheckCircle, roles: BOARD },
      { label: 'Fiscal Year Config', to: '/planning/fiscal-year-config', icon: Settings2, roles: BOARD },
      { label: 'Vendors', to: '/vendors', icon: Truck, roles: MEMBERS },
    ],
    paths: ['/planning'],
  },
  {
    id: 'operation',
    name: 'Event Operation',
    icon: EventOperationIcon,
    items: [
      { label: 'Events', to: '/events', icon: CalendarDays, roles: MEMBERS },
      // events clubs add during the year being operated
      { label: 'Ad-hoc Plan', to: '/planning/adhoc', icon: CalendarPlus, roles: CLUB },
      // Chairman / FC review the events clubs add during the year
      { label: 'Ad-hoc Plan Review', to: '/adhoc-review', icon: CalendarPlus, roles: BOARD },
    ],
  },
  {
    id: 'expense',
    name: 'Expense Tracking & Report',
    icon: ExpenseTrackingIcon,
    items: [
      { label: 'Expenses', to: '/expenses', icon: Receipt, roles: MEMBERS },
      { label: 'Reports', to: '/reports', icon: BarChart3, roles: MEMBERS },
    ],
  },
  {
    id: 'system',
    name: 'System Configuration',
    icon: SystemConfigIcon,
    items: [
      { label: 'Users & Permissions', to: '/admin/users', icon: Users, roles: ADMIN },
      { label: 'Vendors', to: '/vendors', icon: Truck, roles: ADMIN },
    ],
  },
];

const startsWith = (path: string, base: string) => path === base || path.startsWith(base + '/');

/** The apps the current role can open, each with only its visible items. */
export function useApps(): AppModule[] {
  const { role } = useRole();
  return APPS.map((app) => ({
    ...app,
    items: app.items.filter((i) => !i.roles || (role !== null && i.roles.includes(role))),
  })).filter((app) => app.items.length > 0);
}

/** The app a path belongs to (the longest matching menu path wins). */
export function appForPath(apps: AppModule[], path: string): AppModule | undefined {
  let best: { app: AppModule; len: number } | undefined;
  for (const app of apps)
    for (const base of [...app.items.map((i) => i.to), ...(app.paths ?? [])])
      if (startsWith(path, base) && (!best || base.length > best.len)) best = { app, len: base.length };
  return best?.app;
}
