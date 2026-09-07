import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { apiRequest, ApiError, withSessionLock } from '../lib/api';
import type { Role } from '../data/mock';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  clubId: string | null;
  club: string | null;
}
interface AuthResponse { user: AuthUser; }
interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  error: string;
  retry: () => void;
  signIn: (email: string, password: string) => Promise<void>;
  signInGoogle: (credential: string) => Promise<void>;
  signOut: () => Promise<void>;
}
const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const revision = useRef(0);
  const channel = useRef<BroadcastChannel | null>(null);

  const restore = useCallback(async (initial = false) => {
    const current = ++revision.current;
    if (initial) { setLoading(true); setError(''); }
    try {
      const result = await apiRequest<AuthResponse>('/auth/me');
      if (current === revision.current) setUser(result.user);
    } catch (failure) {
      if (current !== revision.current) return;
      if (failure instanceof ApiError && failure.status === 401) setUser(null);
      else if (initial) setError('Unable to connect to ADMA. Please try again.');
    } finally { if (current === revision.current) setLoading(false); }
  }, []);

  useEffect(() => {
    void restore(true);
    const expired = () => { ++revision.current; setUser(null); setLoading(false); };
    const focus = () => { if (document.visibilityState === 'visible') void restore(); };
    window.addEventListener('adma:session-expired', expired);
    window.addEventListener('focus', focus);
    const interval = window.setInterval(focus, 60000);
    if ('BroadcastChannel' in window) {
      channel.current = new BroadcastChannel('adma-auth');
      channel.current.onmessage = event => {
        if (event.data === 'signed-out') expired(); else void restore();
      };
    }
    return () => {
      ++revision.current;
      window.removeEventListener('adma:session-expired', expired);
      window.removeEventListener('focus', focus);
      window.clearInterval(interval);
      channel.current?.close();
      channel.current = null;
    };
  }, [restore]);

  async function login(path: string, json: unknown) {
    ++revision.current;
    const result = await withSessionLock(() => apiRequest<AuthResponse>(path, { method: 'POST', json }));
    ++revision.current;
    setUser(result.user);
    setError('');
    setLoading(false);
    channel.current?.postMessage('signed-in');
  }

  async function signOut() {
    ++revision.current;
    // Keep the page open on failure so the user can retry server-side revocation.
    await withSessionLock(() => apiRequest<void>('/auth/logout', { method: 'POST' }));
    ++revision.current;
    setUser(null);
    setError('');
    setLoading(false);
    channel.current?.postMessage('signed-out');
    window.google?.accounts.id.disableAutoSelect();
  }

  return <AuthContext.Provider value={{ user, loading, error, retry: () => void restore(true), signIn: (email, password) => login('/auth/login', { email, password }), signInGoogle: credential => login('/auth/google', { credential }), signOut }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth outside AuthProvider');
  return context;
}
