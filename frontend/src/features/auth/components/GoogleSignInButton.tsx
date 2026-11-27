import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useMutation } from '@tanstack/react-query';
import { googleLoginApi } from '../api/auth.api';
import { useAuthStore } from '@/stores/useAuthStore';
import { apiErrorMessage } from '@/utils/api-error';

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (options: { client_id: string; callback: (response: { credential: string }) => void }) => void;
          renderButton: (element: HTMLElement, options: Record<string, unknown>) => void;
        };
      };
    };
  }
}

export function GoogleSignInButton() {
  const target = useRef<HTMLDivElement>(null);
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;
  const setAuth = useAuthStore((state) => state.setAuth);
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname ?? '/';
  const mutation = useMutation({
    mutationFn: googleLoginApi,
    onSuccess: ({ data }) => {
      setAuth(data.user);
      navigate(from, { replace: true });
    },
  });

  useEffect(() => {
    if (!clientId || !target.current) return;
    const render = () => {
      if (!window.google || !target.current) return;
      window.google.accounts.id.initialize({ client_id: clientId, callback: ({ credential }) => mutation.mutate(credential) });
      target.current.replaceChildren();
      window.google.accounts.id.renderButton(target.current, { theme: 'outline', size: 'large', width: 416, text: 'continue_with' });
    };
    const existing = document.querySelector<HTMLScriptElement>('script[data-adma-google]');
    if (existing) {
      if (window.google) render(); else existing.addEventListener('load', render, { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.dataset.admaGoogle = 'true';
    script.addEventListener('load', render, { once: true });
    document.head.appendChild(script);
  }, [clientId]);

  if (!clientId) return null;
  return (
    <div className="space-y-2">
      <div ref={target} className="flex min-h-10 justify-center" />
      {mutation.isError && <p className="text-center text-[12px] text-priority-high">{apiErrorMessage(mutation.error, 'Google Sign-in failed.')}</p>}
    </div>
  );
}
