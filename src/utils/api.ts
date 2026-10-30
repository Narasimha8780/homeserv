export const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

// Carries the HTTP status so screens can react to a specific case — e.g. 409 when a
// number is already registered — instead of matching on error wording.
export class ApiError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export const isApiError = (err: unknown, status?: number): err is ApiError =>
  err instanceof ApiError && (status === undefined || err.status === status);

// Kept in memory only; a refresh requires Google sign-in again.
let adminCredential: string | null = null;
export function setAdminCredential(credential: string | null) { adminCredential = credential; }

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const headers = new Headers(options?.headers);
  headers.set('Content-Type', 'application/json');
  if (path.startsWith('/admin/') && adminCredential) headers.set('Authorization', `Bearer ${adminCredential}`);
  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  if (path.startsWith('/admin/') && (res.status === 401 || res.status === 403)) {
    setAdminCredential(null);
    window.dispatchEvent(new Event('homeserv:admin-signout'));
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new ApiError(body.error || `Request failed: ${res.status}`, res.status);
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
