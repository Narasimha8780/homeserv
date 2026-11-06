export const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

// Carries the HTTP status so screens can react to a specific case — e.g. 409 when a
// number is already registered — instead of matching on error wording.
export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export const isApiError = (err: unknown, status?: number): err is ApiError =>
  err instanceof ApiError && (status === undefined || err.status === status);

// Kept in memory only; a refresh requires Google sign-in again.
let adminCredential: string | null = null;
export function setAdminCredential(credential: string | null) { adminCredential = credential; }

export type SessionRole = 'customer' | 'captain';
const sessionKey = (role: SessionRole) => `homeserv_session_${role}`;
export function getSessionToken(role: SessionRole): string | null {
  try { return localStorage.getItem(sessionKey(role)); } catch { return null; }
}
export function saveSessionToken(role: SessionRole, token: string | null) {
  if (token) localStorage.setItem(sessionKey(role), token);
  else localStorage.removeItem(sessionKey(role));
}

async function request<T>(path: string, options?: RequestInit, sessionRole?: SessionRole): Promise<T> {
  const headers = new Headers(options?.headers);
  headers.set('Content-Type', 'application/json');
  if (path.startsWith('/admin/') && adminCredential) headers.set('Authorization', `Bearer ${adminCredential}`);
  const accountRole = sessionRole || (path.startsWith('/captains/') && options?.method === 'PATCH' ? 'captain' : path === '/reviews' && options?.method === 'POST' ? 'customer' : undefined);
  const accountToken = accountRole ? getSessionToken(accountRole) : null;
  if (accountToken) headers.set('Authorization', `Bearer ${accountToken}`);
  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  if (path.startsWith('/admin/') && (res.status === 401 || res.status === 403)) {
    setAdminCredential(null);
    window.dispatchEvent(new Event('homeserv:admin-signout'));
  }
  if (res.status === 401 && accountRole && accountToken && getSessionToken(accountRole) === accountToken) {
    // Keep a deletion credential for retry if cleanup was interrupted.
    if (path !== '/auth/account') {
      saveSessionToken(accountRole, null);
      window.dispatchEvent(new CustomEvent('homeserv:account-signout', { detail: accountRole }));
    }
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new ApiError(body.error || `Request failed: ${res.status}`, res.status, body.code);
  }
  return res.json() as Promise<T>;
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, data: unknown) =>
    request<T>(path, { method: 'POST', body: JSON.stringify(data) }),
  patch: <T>(path: string, data: unknown) =>
    request<T>(path, { method: 'PATCH', body: JSON.stringify(data) }),
};

export const accountApi = (role: SessionRole) => ({
  session: <T>() => request<T>('/auth/session', undefined, role),
  delete: () => request<{ deleted: boolean }>('/auth/account', { method: 'DELETE' }, role),
  signout: () => request('/auth/signout', { method: 'POST' }, role),
});
