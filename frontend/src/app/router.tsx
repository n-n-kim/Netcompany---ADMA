import type { ComponentType } from 'react';
import { createBrowserRouter, Outlet } from 'react-router';
import ErrorPage from '@/pages/ErrorPage';
import { ProtectedRoute } from '@/features/auth';
import { AppLayout } from '@/components/layout/app/AppLayout';
import { AuthLayout } from '@/components/layout/auth/AuthLayout';

// Lazy load: mỗi page là một chunk riêng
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

      // Protected pages — phải đăng nhập mới vào được
      {
        // element: <ProtectedRoute />,
        children: [
          {
            element: <AppLayout />,
            children: [
              { path: '/', lazy: page(() => import('@/pages/HomePage')) },
              {
                path: '/planning/fiscal-year-config',
                lazy: page(() => import('@/pages/planning/FiscalYearConfigPage')),
              },
              { path: '/events', lazy: page(() => import('@/pages/events/EventListPage')) },
              {
                path: '/approval-queue',
                lazy: page(() => import('@/pages/events/EventApprovalDashboardPage')),
              },
              {
                path: '/approval-queue/:planId',
                lazy: page(() => import('@/pages/events/EventApprovalDashboardPage')),
              },
              {
                path: '/approval-queue/:planId/events/:eventId/info',
                lazy: page(() => import('@/pages/events/EventInfoReviewPage')),
              },
              {
                path: '/approval-queue/:planId/events/:eventId/budget',
                lazy: page(() => import('@/pages/events/EventBudgetReviewPage')),
              },
              {
                path: '/approval-queue/:planId/events/:eventId/sign-off',
                lazy: page(() => import('@/pages/events/EventSignOffPage')),
              },
            ],
          },
        ],
      },

      { path: '*', lazy: page(() => import('@/pages/NotFoundPage')) },
    ],
  },
]);
