import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useAuth } from '../context/AuthContext';
import { apiRequest, ApiError, withSessionLock } from '../lib/api';
import { loadGoogle } from '../lib/google';

function loginError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 429) return 'Too many sign-in attempts. Please wait a minute and try again.';
    if (error.status === 401) return error.message;
    if (error.status === 400) return 'Please check your email and password.';
  }
  return 'Unable to sign in right now. Please try again.';
}

export default function Login() {
  const { signIn, signInGoogle } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [googleStatus, setGoogleStatus] = useState('Loading Google sign-in…');
  const [googleAttempt, setGoogleAttempt] = useState(0);
  const googleContainer = useRef<HTMLDivElement>(null);
  const googleLogin = useRef(signInGoogle);
  googleLogin.current = signInGoogle;
  const submitting = useRef(false);

  useEffect(() => {
    let active = true;
    setGoogleStatus('Loading Google sign-in…');
    const setup = async () => {
      try {
        const config = await withSessionLock(() => apiRequest<{ clientId: string | null; nonce: string | null }>('/auth/google/config'));
        if (!active) return;
        if (!config.clientId || !config.nonce) { setGoogleStatus('Google sign-in is not available yet.'); return; }
        await loadGoogle();
        if (!active || !googleContainer.current) return;
        window.google!.accounts.id.initialize({
          client_id: config.clientId,
          nonce: config.nonce,
          auto_select: false,
          callback: async result => {
            if (!active || submitting.current) return;
            submitting.current = true;
            setBusy(true); setError('');
            try { await googleLogin.current(result.credential); }
            catch (failure) { if (active) { setError(loginError(failure)); setGoogleAttempt(value => value + 1); } }
            finally { submitting.current = false; if (active) setBusy(false); }
          },
        });
        googleContainer.current.replaceChildren();
        window.google!.accounts.id.renderButton(googleContainer.current, { theme: 'outline', size: 'large', width: 320, text: 'signin_with' });
        setGoogleStatus('');
      } catch { if (active) setGoogleStatus('Google sign-in could not load.'); }
    };
    void setup();
    return () => { active = false; };
  }, [googleAttempt]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true); setError('');
    try { await signIn(email.trim(), password); }
    catch (failure) { setError(loginError(failure)); }
    finally { submitting.current = false; setBusy(false); }
  }

  return (
    <main className="min-h-screen bg-slate-50 flex items-center justify-center px-4 py-10">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm" aria-labelledby="login-title">
        <div className="mb-8">
          <p className="text-sm font-bold tracking-[0.22em] text-slate-800 mb-6">ADMA</p>
          <h1 id="login-title" className="text-2xl font-semibold text-slate-900">Welcome back</h1>
          <p className="mt-2 text-sm text-slate-500">Sign in to After Dark Management Application.</p>
        </div>
        {error && <div role="alert" className="mb-5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
        <form onSubmit={submit} className="space-y-5" aria-busy={busy}>
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-slate-700 mb-1.5">Email</label>
            <input id="email" name="email" type="email" autoComplete="username" required maxLength={254} value={email} onChange={event => setEmail(event.target.value)} disabled={busy} className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="you@example.com" />
          </div>
          <div>
            <label htmlFor="password" className="block text-sm font-medium text-slate-700 mb-1.5">Password</label>
            <div className="relative">
              <input id="password" name="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" required maxLength={128} value={password} onChange={event => setPassword(event.target.value)} disabled={busy} className="w-full rounded-lg border border-slate-300 pl-3 pr-16 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              <button type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} className="absolute right-3 top-3 text-xs font-medium text-slate-600">{showPassword ? 'Hide' : 'Show'}</button>
            </div>
            <p className="mt-2 text-xs text-slate-500">Use your ADMA password here.</p>
          </div>
          <button type="submit" disabled={busy} className="w-full rounded-lg bg-slate-900 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50">{busy ? 'Signing in…' : 'Sign in'}</button>
        </form>
        <div className="my-6 flex items-center gap-3 text-xs text-slate-400"><div className="h-px flex-1 bg-slate-200" />or<div className="h-px flex-1 bg-slate-200" /></div>
        <div className={busy ? 'pointer-events-none opacity-50' : ''} inert={busy}>
          <div ref={googleContainer} className="flex justify-center" />
          {googleStatus && <p role="status" className="text-center text-xs text-slate-500">{googleStatus}</p>}
          {googleStatus.includes('could not') && <button type="button" onClick={() => setGoogleAttempt(value => value + 1)} className="block mx-auto mt-2 text-sm text-blue-700">Retry Google sign-in</button>}
        </div>
        <p className="mt-7 text-center text-xs leading-5 text-slate-500">Need an account? Contact your ADMA administrator.</p>
      </section>
    </main>
  );
}
