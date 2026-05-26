const API_BASE = '/api';

// ─── Token Storage ──────────────────────────────────────────

/** Get stored access token */
export function getToken(): string | null {
  return localStorage.getItem('ams_token');
}

/** Set access token */
export function setToken(token: string): void {
  localStorage.setItem('ams_token', token);
}

/** Get stored refresh token */
export function getRefreshToken(): string | null {
  return localStorage.getItem('ams_refresh_token');
}

/** Set refresh token */
export function setRefreshToken(token: string): void {
  localStorage.setItem('ams_refresh_token', token);
}

/** Clear all auth tokens and user data */
export function clearAllTokens(): void {
  localStorage.removeItem('ams_token');
  localStorage.removeItem('ams_refresh_token');
  localStorage.removeItem('ams_user');
}

/** @deprecated Use clearAllTokens() instead */
export function clearToken(): void {
  clearAllTokens();
}

// ─── User Storage ───────────────────────────────────────────

/** Get stored user */
export function getStoredUser(): any | null {
  const u = localStorage.getItem('ams_user');
  return u ? JSON.parse(u) : null;
}

export function setStoredUser(user: any): void {
  localStorage.setItem('ams_user', JSON.stringify(user));
}

// ─── Token Refresh Logic ────────────────────────────────────

let isRefreshing = false;
let refreshPromise: Promise<boolean> | null = null;

/**
 * Attempt to refresh the access token using the stored refresh token.
 * Returns true if successful, false otherwise.
 * Uses a singleton promise to avoid concurrent refresh requests.
 */
async function tryRefreshToken(): Promise<boolean> {
  if (isRefreshing && refreshPromise) {
    return refreshPromise;
  }

  isRefreshing = true;
  refreshPromise = (async () => {
    const refresh = getRefreshToken();
    if (!refresh) {
      isRefreshing = false;
      refreshPromise = null;
      return false;
    }

    try {
      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: refresh }),
      });

      if (!res.ok) {
        clearAllTokens();
        isRefreshing = false;
        refreshPromise = null;
        return false;
      }

      const data = await res.json();
      setToken(data.accessToken);
      setRefreshToken(data.refreshToken);
      isRefreshing = false;
      refreshPromise = null;
      return true;
    } catch {
      clearAllTokens();
      isRefreshing = false;
      refreshPromise = null;
      return false;
    }
  })();

  return refreshPromise;
}

// ─── Authenticated Fetch ────────────────────────────────────

/** Authenticated fetch wrapper with automatic token refresh on 401 */
export async function apiFetch(path: string, opts: RequestInit = {}): Promise<Response> {
  const token = getToken();
  const headers: Record<string, string> = {
    ...(opts.headers as Record<string, string> ?? {}),
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (!(opts.body instanceof FormData)) headers['Content-Type'] = 'application/json';

  let res = await fetch(`${API_BASE}${path}`, { ...opts, headers });

  // If we got a 401 and have a refresh token, try to refresh and retry once
  if (res.status === 401 && getRefreshToken()) {
    const refreshed = await tryRefreshToken();
    if (refreshed) {
      // Retry the original request with the new access token
      const newToken = getToken();
      if (newToken) headers['Authorization'] = `Bearer ${newToken}`;
      res = await fetch(`${API_BASE}${path}`, { ...opts, headers });
    } else {
      // Refresh failed — redirect to login
      window.location.href = '/auth';
    }
  }

  return res;
}

// ─── Typed Helpers ──────────────────────────────────────────

/** Typed GET */
export async function apiGet<T>(path: string): Promise<T> {
  const res = await apiFetch(path);
  if (!res.ok) throw new Error((await res.json()).error ?? res.statusText);
  return res.json();
}

/** Typed POST */
export async function apiPost<T>(path: string, body?: any): Promise<T> {
  const res = await apiFetch(path, {
    method: 'POST',
    body: body instanceof FormData ? body : JSON.stringify(body ?? {}),
  });
  if (!res.ok) throw new Error((await res.json()).error ?? res.statusText);
  return res.json();
}

/** Typed PATCH */
export async function apiPatch<T>(path: string, body?: any): Promise<T> {
  const res = await apiFetch(path, { method: 'PATCH', body: JSON.stringify(body ?? {}) });
  if (!res.ok) throw new Error((await res.json()).error ?? res.statusText);
  return res.json();
}

/** Typed DELETE */
export async function apiDelete(path: string): Promise<void> {
  const res = await apiFetch(path, { method: 'DELETE' });
  if (!res.ok) throw new Error((await res.json()).error ?? res.statusText);
}
