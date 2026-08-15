export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080";

const TOKEN_KEY = "ekatha_token";
/** Last-known user + page permissions, so the shell can paint before /me answers. */
export const AUTH_CACHE_KEY = "ekatha_auth";
/** Persisted SWR cache. Cleared with the session so the next account starts clean. */
export const SWR_CACHE_KEY = "ekatha_swr_cache";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string): void {
  window.localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
  window.localStorage.removeItem(TOKEN_KEY);
}

/** Everything this browser remembers about who is signed in. */
export function clearStoredSession(): void {
  if (typeof window === "undefined") return;
  for (const key of [TOKEN_KEY, AUTH_CACHE_KEY, SWR_CACHE_KEY]) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Storage unavailable — nothing was stored to begin with.
    }
  }
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

/**
 * An expired or missing session ends one way: back at the login page.
 *
 * Every request that hits a 401 calls this, and a dashboard page has several in
 * flight at once — a poll, a prefetch, a detail fetch — so without the latch a
 * single expiry would fire a navigation per failed request and, on the way,
 * every one of those failures would raise its own error toast. That is the pile
 * of "Failed to fetch" boxes this exists to prevent: the session is gone, which
 * is one event, and the user should simply arrive at the login screen.
 */
let leavingForLogin = false;

export function isLeavingForLogin(): boolean {
  return leavingForLogin;
}

export function sendToLogin(): void {
  if (leavingForLogin || typeof window === "undefined") return;
  leavingForLogin = true;
  clearStoredSession();
  // `replace`, not `assign`: a dead session is not a page worth going back to.
  window.location.replace("/login");
}

/**
 * The sign-in endpoints answer 401 as an ordinary outcome — a wrong OTP, an
 * expired code — and the login form shows that inline. Bouncing to the login
 * page from the login page would wipe what the user typed and hide the reason.
 */
function isAuthRoute(path: string): boolean {
  return path.startsWith("/api/auth/");
}

interface ApiOptions {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
}

export async function api<T = unknown>(
  path: string,
  opts: ApiOptions = {},
): Promise<T> {
  const headers: Record<string, string> = {};
  const token = getToken();
  if (token) headers.authorization = `Bearer ${token}`;

  let body: string | undefined;
  if (opts.body !== undefined) {
    headers["content-type"] = "application/json";
    body = JSON.stringify(opts.body);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    method: opts.method ?? "GET",
    headers,
    body,
  });

  if (res.status === 204) return undefined as T;

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      (data as { error?: string }).error ?? `Request failed (${res.status})`;
    if (res.status === 401 && !isAuthRoute(path)) sendToLogin();
    throw new ApiError(res.status, message);
  }
  return data as T;
}

/**
 * Download a file from an authenticated endpoint.
 *
 * A plain <a href> can't carry the Bearer token, so fetch the bytes, hand them to
 * the browser as an object URL, and revoke it once the click has been dispatched.
 */
/** A malformed percent-escape must not take the whole download down with it. */
function decodeName(value: string | undefined): string | undefined {
  if (!value) return undefined;
  try {
    return decodeURIComponent(value);
  } catch {
    return undefined;
  }
}

export async function downloadFile(path: string, fallbackName: string): Promise<void> {
  const headers: Record<string, string> = {};
  const token = getToken();
  if (token) headers.authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, { headers });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) sendToLogin();
    throw new ApiError(
      res.status,
      (data as { error?: string }).error ?? `Download failed (${res.status})`,
    );
  }

  // Prefer the server's filename so exports carry the beneficiary's name and
  // application number. `filename*` is read first: it is the form that survives
  // a romanised name with an accent, where plain `filename` has folded it to an
  // underscore. Requires the API to expose the header (see cors() in index.ts) —
  // cross-origin it is unreadable otherwise, and everything lands on the
  // fallback name.
  const disposition = res.headers.get("content-disposition") ?? "";
  const encoded = disposition.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
  const plain = disposition.match(/filename="?([^";]+)"?/i)?.[1];
  const fileName = decodeName(encoded) ?? plain ?? fallbackName;

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
