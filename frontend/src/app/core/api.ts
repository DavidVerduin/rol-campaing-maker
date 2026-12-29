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
const warm = new Map<string, { p: Promise<any>; v?: any }>();
const take = (u: string) => { const w = warm.get(u); warm.delete(u); return w; };
export const get = <T = any>(u: string): Promise<T> => take(u)?.p ?? api<T>('GET', u);
/** Lo que ya trajo `preload`, sin esperar: así la página se pinta llena desde el primer momento. */
export const now = <T = any>(u: string): T | undefined => { const w = warm.get(u); if (w?.v === undefined) return undefined; take(u); return w.v; };
/** Pide los datos de una página antes de enseñarla, para que no aparezca vacía. Espera medio segundo como mucho: con mala conexión, la página se abre y los datos llegan después. */
export async function preload(...urls: string[]): Promise<true> {
  const all = urls.map((u) => { const w: { p: Promise<any>; v?: any } = { p: api('GET', u) }; w.p.then((v) => { w.v = v; }, () => {}); warm.set(u, w); setTimeout(() => { if (warm.get(u) === w) warm.delete(u); }, 3000); return w.p; });
  await Promise.race([Promise.allSettled(all), new Promise((r) => setTimeout(r, 500))]); return true;
}
export const post = <T = any>(u: string, b: unknown = {}) => api<T>('POST', u, b);
export const patch = <T = any>(u: string, b: unknown) => api<T>('PATCH', u, b);
export const del = <T = any>(u: string) => api<T>('DELETE', u);
