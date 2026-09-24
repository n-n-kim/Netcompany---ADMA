import { Outlet } from 'react-router';
import { Toaster } from '@/components/ui/sonner';
import { AppLayout } from './components/layout/app/AppLayout';

export default function App() {
  return (
    <>
      <AppLayout />
      <Toaster />
    </>
  );
}
