export class ApiError extends Error {
  readonly status: number;
  readonly fieldErrors: Record<string, string>;

  constructor(status: number, message: string, fieldErrors: Record<string, string> = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

const BASE_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:8080').replace(/\/+$/, '');
const TIMEOUT_MS = 20_000;

interface Session {
  getToken: () => string | null;
  onUnauthorized: () => void;
}

let session: Session = { getToken: () => null, onUnauthorized: () => {} };

/** Called once by the auth provider so the client can attach the token and react to an expired session. */
export function configureApi(next: Session) {
  session = next;
}

interface Options {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Record<string, string | number | undefined>;
  /** false for the login call: a 401 there means "wrong password", not "session expired". */
  auth?: boolean;
}

export async function api<T>(path: string, options: Options = {}): Promise<T> {
  const { method = 'GET', body, query, auth = true } = options;

  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined) params.set(key, String(value));
  }
  const qs = params.toString();

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = auth ? session.getToken() : null;
  if (token) headers.Authorization = `Bearer ${token}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}${qs ? `?${qs}` : ''}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection and that the backend is running.');
  } finally {
    clearTimeout(timer);
  }

  if (response.status === 204) return undefined as T;

  let data: unknown = null;
  const text = await response.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    if (response.status === 401 && auth) session.onUnauthorized();
    throw toApiError(response.status, data);
  }

  return data as T;
}

function toApiError(status: number, data: unknown): ApiError {
  const body = (data ?? {}) as { message?: unknown; fieldErrors?: unknown };
  const fieldErrors =
    body.fieldErrors && typeof body.fieldErrors === 'object' ? (body.fieldErrors as Record<string, string>) : {};

  if (typeof body.message === 'string' && body.message.trim()) return new ApiError(status, body.message, fieldErrors);

  const fallback =
    status === 401 ? 'Your session has expired. Please sign in again.'
    : status === 403 ? 'You do not have permission to do that.'
    : status === 404 ? 'The requested item could not be found.'
    : status >= 500 ? 'The server ran into a problem. Please try again.'
    : `The request failed (${status}).`;
  return new ApiError(status, fallback, fieldErrors);
}

/**
 * Spring Data serialises a page either flat ({ content, totalElements, ... }) or grouped
 * ({ content, page: { totalElements, ... } }) depending on configuration. Accept both.
 */
export function normalizePage<T>(raw: unknown): { content: T[]; totalElements: number; totalPages: number; number: number; size: number } {
  const r = (raw ?? {}) as Record<string, unknown> & { page?: Record<string, unknown> };
  const meta = (r.page ?? r) as Record<string, unknown>;
  const content = Array.isArray(r.content) ? (r.content as T[]) : [];
  const num = (v: unknown, fallback: number) => (typeof v === 'number' ? v : fallback);
  return {
    content,
    totalElements: num(meta.totalElements, content.length),
    totalPages: num(meta.totalPages, 1),
    number: num(meta.number, 0),
    size: num(meta.size, content.length),
  };
}
