import { Navigate } from 'react-router';
import { useAuthStore } from '@/stores/useAuthStore';
import { LoginForm } from '@/features/auth/components/LoginForm';

export default function LoginPage() {
  // Already signed in: skip the form. An expired session is caught by ProtectedRoute and sent back here.
  const user = useAuthStore((s) => s.user);
  if (user) return <Navigate to="/" replace />;
  return <LoginForm />;
}
