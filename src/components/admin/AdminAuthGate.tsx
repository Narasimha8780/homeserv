import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ShieldCheck, LockKeyhole, LoaderCircle } from 'lucide-react';
import { HomeBrand } from '../ui/HomeBrand';
import { api, setAdminCredential } from '../../utils/api';

type GoogleIdentity = {
  initialize: (options: { client_id: string; callback: (response: { credential: string }) => void; auto_select: boolean }) => void;
  renderButton: (element: HTMLElement, options: { theme: string; size: string; text: string; width: number }) => void;
  disableAutoSelect: () => void;
};
declare global {
  interface Window { google?: { accounts: { id: GoogleIdentity } } }
}
let sdk: Promise<GoogleIdentity> | undefined;
function loadGoogleIdentity() {
  if (window.google?.accounts.id) return Promise.resolve(window.google.accounts.id);
  if (!sdk) sdk = new Promise<GoogleIdentity>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.onload = () => window.google?.accounts.id ? resolve(window.google.accounts.id) : reject(new Error('Google sign-in could not load.'));
    script.onerror = () => { script.remove(); reject(new Error('Could not connect to Google. Check your connection and try again.')); };
    document.head.appendChild(script);
  }).catch((error) => { sdk = undefined; throw error; });
  return sdk;
}

export function AdminAuthGate({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<{ email: string; expiresAt: number } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);
  const button = useRef<HTMLDivElement>(null);
  const attempt = useRef(0);
  const clientId = import.meta.env.VITE_GOOGLE_ADMIN_CLIENT_ID as string | undefined;

  useEffect(() => {
    document.title = 'HomeServ Admin';
    const signOut = () => {
      attempt.current++;
      setAdminCredential(null);
      setSession(null);
      setBusy(false);
      window.google?.accounts.id.disableAutoSelect();
    };
    window.addEventListener('homeserv:admin-signout', signOut);
    return () => {
      window.removeEventListener('homeserv:admin-signout', signOut);
      setAdminCredential(null);
    };
  }, []);

  useEffect(() => {
    if (!session) return;
    const timeout = window.setTimeout(() => {
      window.dispatchEvent(new Event('homeserv:admin-signout'));
      setError('Your sign-in has expired. Please sign in again.');
    }, Math.max(0, session.expiresAt - Date.now()));
    return () => window.clearTimeout(timeout);
  }, [session]);

  useEffect(() => {
    if (!clientId || session) return;
    let active = true;
    loadGoogleIdentity().then((google) => {
      if (!active || !button.current) return;
      google.initialize({
        client_id: clientId,
        auto_select: false,
        callback: async ({ credential }) => {
          const currentAttempt = ++attempt.current;
          setBusy(true);
          setError('');
          setAdminCredential(credential);
          try {
            const identity = await api.get<{ email: string; expiresAt: number }>('/admin/me');
            if (active && currentAttempt === attempt.current) setSession(identity);
          } catch (err) {
            // Authorization failures also dispatch sign-out from the API client.
            if (active) {
              setAdminCredential(null);
              setError(err instanceof Error ? err.message : 'Could not sign in. Try again.');
            }
          } finally {
            if (active) setBusy(false);
          }
        },
      });
      button.current.replaceChildren();
      google.renderButton(button.current, { theme: 'outline', size: 'large', text: 'signin_with', width: Math.min(320, button.current.clientWidth) });
    }).catch((err: Error) => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [clientId, session, retry]);

  if (session) return children;
  return (
    <main className="min-h-dvh bg-surface flex flex-col">
      <header className="border-b border-line bg-surface-solid p-5 sm:px-8"><HomeBrand /></header>
      <div className="flex-1 grid place-items-center px-4 py-12">
        <section className="card w-full max-w-md p-6 sm:p-9 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-soft text-accent-ink"><ShieldCheck className="h-7 w-7" /></span>
          <h1 className="mt-5 text-2xl font-bold text-ink">Admin sign in</h1>
          <p className="mt-2 text-sm text-ink-2">Manage HomeServ listings, categories and cities.</p>
          <p className="mt-5 text-sm text-ink-2">Sign in with <strong className="text-ink">admin@home-serv.in</strong></p>
          <div className="mt-6 relative" aria-busy={busy}>
            <div ref={button} className={`flex justify-center min-h-11 ${busy ? 'pointer-events-none opacity-50' : ''}`} />
            {busy && <p role="status" className="mt-3 text-sm text-ink-2 flex justify-center gap-2"><LoaderCircle className="h-4 w-4 animate-spin" /> Checking access…</p>}
          </div>
          {!clientId && <p role="alert" className="mt-4 text-sm text-ink-2">Google sign-in is not configured yet. Contact the site administrator.</p>}
          {error && <div role="alert" className="mt-4 text-sm text-danger-ink"><p>{error}</p><button type="button" className="btn btn-secondary mt-3" onClick={() => { setError(''); setRetry((value) => value + 1); }}>Try again</button></div>}
          <p className="mt-7 pt-5 border-t border-line text-xs text-ink-3 flex justify-center gap-2 items-center"><LockKeyhole className="h-3.5 w-3.5 shrink-0" /> Access is limited to the authorized admin account.</p>
        </section>
      </div>
    </main>
  );
}
