export class ApiError extends Error { constructor(public status: number, message: string) { super(message); } }

/** Cliente HTTP mínimo: JSON por defecto; un Blob se envía tal cual. */
export async function api<T = any>(method: string, url: string, body?: unknown): Promise<T> {
  const raw = body instanceof Blob;
  let r: Response;
  try {
    r = await fetch('/api' + url, {
      method,
      headers: body === undefined ? {} : { 'content-type': raw ? (body as Blob).type || 'application/octet-stream' : 'application/json' },
      body: body === undefined ? undefined : raw ? (body as Blob) : JSON.stringify(body),
    });
  } catch { throw new ApiError(0, 'Sin conexión con el servidor'); }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiError(r.status, data.error || `Error ${r.status}`);
  return data as T;
}
export const get = <T = any>(u: string) => api<T>('GET', u);
export const post = <T = any>(u: string, b: unknown = {}) => api<T>('POST', u, b);
export const patch = <T = any>(u: string, b: unknown) => api<T>('PATCH', u, b);
export const del = <T = any>(u: string) => api<T>('DELETE', u);
