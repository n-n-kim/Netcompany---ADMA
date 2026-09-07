declare global {
  interface Window {
    google?: {
      accounts: { id: {
        initialize: (options: { client_id: string; nonce: string; callback: (result: { credential: string }) => void; auto_select: boolean }) => void;
        renderButton: (parent: HTMLElement, options: { theme: string; size: string; width: number; text: string }) => void;
        disableAutoSelect: () => void;
      } };
    };
  }
}

let googleScript: Promise<void> | null = null;
export function loadGoogle(): Promise<void> {
  if (window.google) return Promise.resolve();
  if (googleScript) return googleScript;
  googleScript = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    const timer = window.setTimeout(() => fail(), 15000);
    const fail = () => {
      window.clearTimeout(timer);
      script.remove();
      googleScript = null;
      reject(new Error('Google sign-in could not load. Please try again.'));
    };
    script.onload = () => {
      window.clearTimeout(timer);
      if (window.google) resolve(); else fail();
    };
    script.onerror = fail;
    document.head.appendChild(script);
  });
  return googleScript;
}
