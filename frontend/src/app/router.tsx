import type { ComponentType } from 'react';
import { createBrowserRouter } from 'react-router';
import App from '@/App';
import ErrorPage from '@/pages/ErrorPage';
import { ProtectedRoute } from '@/features/auth';
import { AppLayout } from '@/components/layout/app/AppLayout';

// Lazy load: mỗi page là một chunk riêng
const page = (loader: () => Promise<{ default: ComponentType }>) => async () => ({
  Component: (await loader()).default,
});

export const router = createBrowserRouter([
  {
    path: '/',
    element: <App />,
    errorElement: <ErrorPage />,
    children: [
      { index: true, lazy: page(() => import('@/pages/HomePage')) },
      { path: 'login', lazy: page(() => import('@/pages/auth/LoginPage')) },

      // Các route cần đăng nhập — bọc trong AppLayout (Sidebar + Header)
      {
        element: <ProtectedRoute />,
        children: [
          {
            element: <AppLayout />,
            children: [
              { path: 'products', lazy: page(() => import('@/pages/products/ProductListPage')) },
              { path: 'products/new', lazy: page(() => import('@/pages/products/ProductCreatePage')) },
              { path: 'products/:id', lazy: page(() => import('@/pages/products/ProductDetailPage')) },
            ],
          },
        ],
      },

      { path: '*', lazy: page(() => import('@/pages/NotFoundPage')) },
    ],
  },
]);
