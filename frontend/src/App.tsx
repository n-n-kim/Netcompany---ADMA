import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Login from './pages/Login';
import { AppProvider } from './context/AppContext';
import { AppShell } from './components/Shell';

import Dashboard from './pages/Dashboard';

import AdminClubs from './pages/admin/AdminClubs';
import AdminUsers from './pages/admin/AdminUsers';
import AdminRoles from './pages/admin/AdminRoles';
import AdminParameters from './pages/admin/AdminParameters';
import AdminActionLog from './pages/admin/AdminActionLog';

import BudgetSettings from './pages/budget/BudgetSettings';
import BudgetCategories from './pages/budget/BudgetCategories';
import PriceCatalogue from './pages/budget/PriceCatalogue';
import BudgetPlans from './pages/budget/BudgetPlans';
import BudgetPlanForm from './pages/budget/BudgetPlanForm';
import BudgetPlanDetail from './pages/budget/BudgetPlanDetail';
import BudgetPlanHistory from './pages/budget/BudgetPlanHistory';
import Adjustments from './pages/budget/Adjustments';
import AdjustmentForm from './pages/budget/AdjustmentForm';
import AdjustmentDetail from './pages/budget/AdjustmentDetail';

import Events from './pages/events/Events';
import EventForm from './pages/events/EventForm';
import EventDetail from './pages/events/EventDetail';
import EventThread from './pages/events/EventThread';
import EventHistory from './pages/events/EventHistory';

import ReviewBudgetPlans from './pages/review/ReviewBudgetPlans';
import ReviewBudgetPlanDetail from './pages/review/ReviewBudgetPlanDetail';
import ReviewAdjustments from './pages/review/ReviewAdjustments';
import ReviewAdjustmentDetail from './pages/review/ReviewAdjustmentDetail';

import Expenses from './pages/expenses/Expenses';
import ExpenseNew from './pages/expenses/ExpenseNew';
import ExpenseDetail from './pages/expenses/ExpenseDetail';
import FCControlCenter from './pages/expenses/FCControlCenter';
import ExpenseReviewQueue from './pages/expenses/ExpenseReviewQueue';
import ExpenseReviewDetail from './pages/expenses/ExpenseReviewDetail';
import FCAllInvoices from './pages/expenses/FCAllInvoices';
import UnplannedExpenses from './pages/expenses/UnplannedExpenses';
import ExpenseOverview from './pages/expenses/ExpenseOverview';
import ClubExpenseDetail from './pages/expenses/ClubExpenseDetail';
import ExpenseReport from './pages/expenses/ExpenseReport';

import Reports from './pages/Reports';

export default function App() {
  return <BrowserRouter><AuthProvider><AuthenticatedApp /></AuthProvider></BrowserRouter>;
}

function AuthenticatedApp() {
  const { user, loading, error, retry } = useAuth();
  const location = useLocation();
  if (loading) return <main className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500" role="status">Loading your session…</main>;
  if (error) return <main className="min-h-screen flex flex-col gap-4 items-center justify-center bg-slate-50"><p role="alert">{error}</p><button onClick={retry} className="rounded bg-slate-900 px-4 py-2 text-white">Retry</button></main>;
  if (!user) {
    return location.pathname === '/login' ? <Login /> : <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />;
  }
  if (location.pathname === '/login') {
    const from = (location.state as { from?: unknown } | null)?.from;
    const destination = typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') && !from.startsWith('/login') ? from : '/dashboard';
    return <Navigate to={destination} replace />;
  }
  return (
      <AppProvider key={user.id}>
        <AppShell>
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<Dashboard />} />

            {/* Admin */}
            <Route path="/admin/clubs" element={<AdminClubs />} />
            <Route path="/admin/users" element={<AdminUsers />} />
            <Route path="/admin/roles" element={<AdminRoles />} />
            <Route path="/admin/parameters" element={<AdminParameters />} />
            <Route path="/admin/action-log" element={<AdminActionLog />} />

            {/* Budget Planning */}
            <Route path="/budget/settings" element={<BudgetSettings />} />
            <Route path="/budget/categories" element={<BudgetCategories />} />
            <Route path="/budget/price-catalogue" element={<PriceCatalogue />} />
            <Route path="/budget/plans" element={<BudgetPlans />} />
            <Route path="/budget/plans/new" element={<BudgetPlanForm />} />
            <Route path="/budget/plans/:planId/edit" element={<BudgetPlanForm />} />
            <Route path="/budget/plans/:planId/history" element={<BudgetPlanHistory />} />
            <Route path="/budget/plans/:planId" element={<BudgetPlanDetail />} />

            {/* Budget Adjustments */}
            <Route path="/budget/adjustments" element={<Adjustments />} />
            <Route path="/budget/adjustments/new" element={<AdjustmentForm />} />
            <Route path="/budget/adjustments/:requestId" element={<AdjustmentDetail />} />

            {/* Events */}
            <Route path="/events" element={<Events />} />
            <Route path="/events/new" element={<EventForm />} />
            <Route path="/events/:eventId/edit" element={<EventForm />} />
            <Route path="/events/:eventId/threads/:threadId" element={<EventThread />} />
            <Route path="/events/:eventId/history" element={<EventHistory />} />
            <Route path="/events/:eventId" element={<EventDetail />} />

            {/* Review */}
            <Route path="/review/budget-plans" element={<ReviewBudgetPlans />} />
            <Route path="/review/budget-plans/:planId" element={<ReviewBudgetPlanDetail />} />
            <Route path="/review/adjustments" element={<ReviewAdjustments />} />
            <Route path="/review/adjustments/:requestId" element={<ReviewAdjustmentDetail />} />

            {/* Expenses — Club Owner & Contributor */}
            <Route path="/expenses" element={<Expenses />} />
            <Route path="/expenses/my-invoices" element={<Expenses defaultScope="my" />} />
            <Route path="/expenses/new" element={<ExpenseNew />} />

            {/* Expenses — Financial Controller */}
            <Route path="/expenses/control-center" element={<FCControlCenter />} />
            <Route path="/expenses/pending" element={<ExpenseReviewQueue />} />
            <Route path="/expenses/all-invoices" element={<FCAllInvoices />} />
            <Route path="/expenses/unplanned" element={<UnplannedExpenses />} />
            <Route path="/expenses/review/:invoiceId" element={<ExpenseReviewDetail />} />

            {/* Expenses — Chairman */}
            <Route path="/expenses/overview" element={<ExpenseOverview />} />
            <Route path="/expenses/clubs/:clubId" element={<ClubExpenseDetail />} />
            <Route path="/expenses/reports" element={<ExpenseReport />} />

            {/* Invoice Detail (Club User + FC approved view) */}
            <Route path="/expenses/:invoiceId" element={<ExpenseDetail />} />

            {/* Reports */}
            <Route path="/reports" element={<Reports />} />

            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </AppShell>
      </AppProvider>
  );
}
