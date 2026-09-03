import { createContext, useContext, useReducer, type ReactNode } from 'react';
import {
  type Role, type BudgetPlan, type AdjustmentRequest, type Invoice, type EventRecord,
  BUDGET_PLANS, ADJUSTMENT_REQUESTS, INVOICES, EVENTS, CURRENT_USER_BY_ROLE, USERS,
} from '../data/mock';

interface Toast {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

interface AppState {
  role: Role;
  budgetPlans: BudgetPlan[];
  adjustments: AdjustmentRequest[];
  invoices: Invoice[];
  events: EventRecord[];
  toasts: Toast[];
  sidebarCollapsed: boolean;
}

type AppAction =
  | { type: 'SET_ROLE'; role: Role }
  | { type: 'UPDATE_PLAN_STATUS'; planId: string; status: BudgetPlan['status'] }
  | { type: 'UPDATE_ADJUSTMENT_STATUS'; id: string; status: AdjustmentRequest['status'] }
  | { type: 'UPDATE_INVOICE_STATUS'; id: string; status: Invoice['status']; reviewedBy?: string; reviewNote?: string; reviewedAt?: string }
  | { type: 'UPDATE_INVOICE'; id: string; patch: Partial<Invoice> }
  | { type: 'ADD_TOAST'; message: string; toastType: Toast['type'] }
  | { type: 'REMOVE_TOAST'; id: string }
  | { type: 'TOGGLE_SIDEBAR' }
  | { type: 'ADD_PLAN'; plan: BudgetPlan }
  | { type: 'ADD_INVOICE'; invoice: Invoice }
  | { type: 'ADD_ADJUSTMENT'; req: AdjustmentRequest };

function reducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case 'SET_ROLE':
      return { ...state, role: action.role };
    case 'UPDATE_PLAN_STATUS':
      return {
        ...state,
        budgetPlans: state.budgetPlans.map(p =>
          p.id === action.planId ? { ...p, status: action.status } : p
        ),
      };
    case 'UPDATE_ADJUSTMENT_STATUS':
      return {
        ...state,
        adjustments: state.adjustments.map(a =>
          a.id === action.id ? { ...a, status: action.status } : a
        ),
      };
    case 'UPDATE_INVOICE_STATUS':
      return {
        ...state,
        invoices: state.invoices.map(inv =>
          inv.id === action.id
            ? { ...inv, status: action.status, reviewedBy: action.reviewedBy, reviewNote: action.reviewNote, reviewedAt: action.reviewedAt }
            : inv
        ),
      };
    case 'UPDATE_INVOICE':
      return {
        ...state,
        invoices: state.invoices.map(inv =>
          inv.id === action.id ? { ...inv, ...action.patch } : inv
        ),
      };
    case 'ADD_TOAST': {
      const id = Date.now().toString();
      setTimeout(() => {}, 0); // placeholder for side effect handled by component
      return { ...state, toasts: [...state.toasts, { id, message: action.message, type: action.toastType }] };
    }
    case 'REMOVE_TOAST':
      return { ...state, toasts: state.toasts.filter(t => t.id !== action.id) };
    case 'TOGGLE_SIDEBAR':
      return { ...state, sidebarCollapsed: !state.sidebarCollapsed };
    case 'ADD_PLAN':
      return { ...state, budgetPlans: [...state.budgetPlans, action.plan] };
    case 'ADD_INVOICE':
      return { ...state, invoices: [...state.invoices, action.invoice] };
    case 'ADD_ADJUSTMENT':
      return { ...state, adjustments: [...state.adjustments, action.req] };
    default:
      return state;
  }
}

const AppContext = createContext<{
  state: AppState;
  dispatch: React.Dispatch<AppAction>;
  toast: (message: string, type?: Toast['type']) => void;
  currentUser: (typeof USERS)[number];
} | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, {
    role: 'chairman',
    budgetPlans: BUDGET_PLANS,
    adjustments: ADJUSTMENT_REQUESTS,
    invoices: INVOICES,
    events: EVENTS,
    toasts: [],
    sidebarCollapsed: false,
  });

  const toast = (message: string, type: Toast['type'] = 'success') => {
    dispatch({ type: 'ADD_TOAST', message, toastType: type });
  };

  const currentUser = CURRENT_USER_BY_ROLE[state.role];

  return (
    <AppContext.Provider value={{ state, dispatch, toast, currentUser }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp outside AppProvider');
  return ctx;
}
