import type { ComponentType } from 'react';
import { createBrowserRouter, Outlet } from 'react-router';
import ErrorPage from '@/pages/ErrorPage';
import { ProtectedRoute } from '@/features/auth';
import { AppLayout } from '@/components/layout/app/AppLayout';
import { AuthLayout } from '@/components/layout/auth/AuthLayout';

// Lazy load: each page is a separate chunk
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

      // Protected pages — authentication required
      {
        element: <ProtectedRoute />,
        children: [
          {
            element: <AppLayout />,
            children: [
              { path: '/', lazy: page(() => import('@/pages/HomePage')) },
              {
                path: '/planning/fiscal-year-config',
                lazy: page(() => import('@/pages/planning/FiscalYearConfigPage')),
              },
              {
                path: '/planning/budget',
                lazy: page(() => import('@/pages/planning/BudgetPlanningPage')),
              },
              {
                path: '/planning/feedback',
                lazy: page(() => import('@/pages/planning/FeedbackAdjustmentPage')),
              },
              {
                path: '/planning/events/create',
                lazy: page(() => import('@/pages/planning/CreateEventPage')),
              },
              {
                path: '/planning/events/:eventId/edit',
                lazy: page(() => import('@/pages/planning/CreateEventPage')),
              },
              {
                path: '/approval-queue',
                lazy: page(() => import('@/pages/approval-queue/ApprovalQueuePage')),
              },
              {
                path: '/approval-queue/:planId',
                lazy: page(() => import('@/pages/approval-queue/PlanReviewPage')),
              },
              {
                path: '/approval-queue/:planId/events/:eventId',
                lazy: page(() => import('@/pages/approval-queue/EventReviewPage')),
              },
              {
                path: '/approval-queue/:planId/events/:eventId/budget',
                lazy: page(() => import('@/pages/approval-queue/EventBudgetReviewPage')),
              },
            ],
          },
        ],
      },

      { path: '*', lazy: page(() => import('@/pages/NotFoundPage')) },
    ],
  },
]);
