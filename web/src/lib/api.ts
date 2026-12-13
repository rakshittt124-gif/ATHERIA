export class ApiError extends Error {
  constructor(public status: number, message: string, public code: string) {
    super(message);
  }
}

/** Thin fetch wrapper: same-origin cookies, JSON in/out, readable errors. */
export async function api<T = unknown>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  if (import.meta.env.VITE_PREVIEW) {
    const { mockApi } = await import('./preview/mockApi');
    return (await mockApi(path, init)) as T;
  }
  const { json, headers, ...rest } = init;
  const res = await fetch(`/api${path}`, {
    credentials: 'same-origin',
    ...rest,
    headers: { ...(json !== undefined ? { 'Content-Type': 'application/json' } : {}), ...headers },
    body: json !== undefined ? JSON.stringify(json) : rest.body
  });
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(res.status, body?.error?.message ?? 'Something went wrong. Please try again.', body?.error?.code ?? 'error');
  }
  return body as T;
}

export const post = <T = unknown>(path: string, json?: unknown) => api<T>(path, { method: 'POST', json: json ?? {} });
export const put = <T = unknown>(path: string, json: unknown) => api<T>(path, { method: 'PUT', json });
export const del = <T = unknown>(path: string) => api<T>(path, { method: 'DELETE' });
