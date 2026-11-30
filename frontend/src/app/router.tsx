import type { ComponentType } from 'react';
import { createBrowserRouter, Navigate, Outlet } from 'react-router';
import ErrorPage from '@/pages/ErrorPage';
import { ProtectedRoute, RoleRoute } from '@/features/auth';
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
          { path: '/auth/forgot-password', lazy: page(() => import('@/pages/auth/ForgotPasswordPage')) },
          { path: '/auth/reset-password', lazy: page(() => import('@/pages/auth/ResetPasswordPage')) },
        ],
      },

      // Protected pages — authentication required
      {
        element: <ProtectedRoute />,
        children: [
          // Home: the app launcher, without the sidebar
          { path: '/', lazy: page(() => import('@/pages/HomePage')) },
          {
            element: <AppLayout />,
            children: [
              { path: '/account/security', lazy: page(() => import('@/pages/auth/ChangePasswordPage')) },

              {
                element: <RoleRoute roles={['SYSTEM_ADMIN']} />,
                children: [{ path: '/admin/users', lazy: page(() => import('@/pages/admin/UserManagementPage')) }],
              },
              // Vendors are shared by the whole system: every role can see them
              { path: '/vendors', lazy: page(() => import('@/pages/planning/VendorsPage')) },
              { path: '/planning/vendors', element: <Navigate to="/vendors" replace /> },

              // Chairman: fiscal year configuration (FC may look)
              {
                element: <RoleRoute roles={['CHAIRMAN', 'FINANCIAL_CONTROLLER']} />,
                children: [{ path: '/planning/fiscal-year-config', lazy: page(() => import('@/pages/planning/FiscalYearConfigPage')) }],
              },

              // Club side: plan of next year, feedback & adjustment
              {
                element: <RoleRoute roles={['CLUB_OWNER', 'CONTRIBUTOR']} />,
                children: [
                  { path: '/planning/budget', lazy: page(() => import('@/pages/planning/BudgetPlanningPage')) },
                  { path: '/planning/events/create', lazy: page(() => import('@/pages/planning/CreateEventPage')) },
                  { path: '/planning/events/:eventId/edit', lazy: page(() => import('@/pages/planning/CreateEventPage')) },
                  { path: '/planning/feedback', lazy: page(() => import('@/pages/planning/FeedbackAdjustmentPage')) },
                  { path: '/planning/feedback/:submissionId', lazy: page(() => import('@/pages/planning/FeedbackSubmissionPage')) },
                  // Ad-hoc requests: events added during the year being operated
                  { path: '/planning/adhoc', lazy: page(() => import('@/pages/adhoc/AdhocPlanPage')) },
                  { path: '/planning/adhoc/:requestId', lazy: page(() => import('@/pages/adhoc/AdhocRequestPage')) },
                  // one ad-hoc request = one event: the editor creates both
                  { path: '/planning/adhoc/new', lazy: page(() => import('@/pages/adhoc/AdhocEventEditorPage')) },
                  { path: '/planning/adhoc/events/:eventId/edit', lazy: page(() => import('@/pages/adhoc/AdhocEventEditorPage')) },
                  { path: '/planning/adhoc/:requestId/rounds/:submissionId', lazy: page(() => import('@/pages/adhoc/AdhocRoundPage')) },
                ],
              },

              // Chairman / FC: review
              {
                element: <RoleRoute roles={['CHAIRMAN', 'FINANCIAL_CONTROLLER']} />,
                children: [
                  { path: '/approval-queue', lazy: page(() => import('@/pages/approval-queue/ApprovalQueuePage')) },
                  { path: '/approval-queue/:submissionId', lazy: page(() => import('@/pages/approval-queue/PlanReviewPage')) },
                  { path: '/approval-queue/:submissionId/events/:eventId', lazy: page(() => import('@/pages/approval-queue/EventReviewPage')) },
                  { path: '/approval-queue/:submissionId/events/:eventId/budget', lazy: page(() => import('@/pages/approval-queue/EventBudgetReviewPage')) },
                  { path: '/submissions', lazy: page(() => import('@/pages/approval-queue/SubmissionsPage')) },
                  // Ad-hoc requests: same review screens, events only
                  { path: '/adhoc-review', lazy: page(() => import('@/pages/adhoc/AdhocReviewQueuePage')) },
                  { path: '/adhoc-review/:submissionId', lazy: page(() => import('@/pages/approval-queue/PlanReviewPage')) },
                  { path: '/adhoc-review/:submissionId/events/:eventId', lazy: page(() => import('@/pages/approval-queue/EventReviewPage')) },
                  { path: '/adhoc-review/:submissionId/events/:eventId/budget', lazy: page(() => import('@/pages/approval-queue/EventBudgetReviewPage')) },
                ],
              },

              // Event operation: club members run their events; Chairman / FC follow every club
              {
                element: <RoleRoute roles={['CHAIRMAN', 'FINANCIAL_CONTROLLER', 'CLUB_OWNER', 'CONTRIBUTOR']} />,
                children: [
                  { path: '/events', lazy: page(() => import('@/pages/events/EventOperationsPage')) },
                  { path: '/events/sessions/:sessionId', lazy: page(() => import('@/pages/events/SessionDetailPage')) },
                ],
              },

              // Expense execution: every relevant role can inspect; club members record, FC reviews.
              {
                element: <RoleRoute roles={['CHAIRMAN', 'FINANCIAL_CONTROLLER', 'CLUB_OWNER', 'CONTRIBUTOR']} />,
                children: [
                  { path: '/expenses', lazy: page(() => import('@/pages/expenses/ExpenseOverviewPage')) },
                  { path: '/expenses/:id', lazy: page(() => import('@/pages/expenses/ExpenseDetailPage')) },
                ],
              },
              {
                element: <RoleRoute roles={['CLUB_OWNER', 'CONTRIBUTOR']} />,
                children: [
                  { path: '/expenses/new', lazy: page(() => import('@/pages/expenses/RecordExpensePage')) },
                  { path: '/expenses/:id/edit', lazy: page(() => import('@/pages/expenses/RecordExpensePage')) },
                ],
              },
              {
                element: <RoleRoute roles={['CHAIRMAN', 'FINANCIAL_CONTROLLER', 'CLUB_OWNER', 'CONTRIBUTOR']} />,
                children: [{ path: '/reports', lazy: page(() => import('@/pages/reports/ReportsPage')) }],
              },
            ],
          },
        ],
      },

      { path: '*', lazy: page(() => import('@/pages/NotFoundPage')) },
    ],
  },
]);
