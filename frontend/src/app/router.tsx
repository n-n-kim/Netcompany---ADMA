import type { ComponentType } from 'react';
import { createBrowserRouter, Outlet } from 'react-router';
import ErrorPage from '@/pages/ErrorPage';
import { ProtectedRoute } from '@/features/auth';
import { AppLayout } from '@/components/layout/app/AppLayout';
import { AuthLayout } from '@/components/layout/auth/AuthLayout';

// Lazy load: má»—i page lÃ  má»™t chunk riÃªng
const page = (loader: () => Promise<{ default: ComponentType }>) => async () => ({
  Component: (await loader()).default,
});


export const router = createBrowserRouter([
  {
    element: <Outlet />,
    errorElement: <ErrorPage />,
    children: [
      {
        element: <AuthLayout />,
        children: [
          { path: '/auth/login', lazy: page(() => import('@/pages/auth/LoginPage')) },
        ],
      },

      // Protected pages â€” pháº£i Ä‘Äƒng nháº­p má»›i vÃ o Ä‘Æ°á»£c
      {
        element: <ProtectedRoute />,
        children: [
          {
            element: <AppLayout />,
            children: [
              { path: '/', lazy: page(() => import('@/pages/HomePage')) },
              { path: '/planning', lazy: page(() => import('@/pages/budget-plans/PlanningOverviewPage')) },
              { path: '/planning/fiscal-year-config', lazy: page(() => import('@/pages/planning/FiscalYearConfigPage')) },
              { path: '/planning/new', lazy: page(() => import('@/pages/budget-plans/BudgetPlanBuilderPage')) },
              { path: '/planning/:id', lazy: page(() => import('@/pages/budget-plans/BudgetPlanDetailPage')) },
              { path: '/planning/:id/edit', lazy: page(() => import('@/pages/budget-plans/BudgetPlanBuilderPage')) },
              { path: '/approval-queue', lazy: page(() => import('@/pages/budget-plans/ApprovalQueuePage')) },
            ],
          },
        ],
      },

      { path: '*', lazy: page(() => import('@/pages/NotFoundPage')) },
    ],
  },
]);

