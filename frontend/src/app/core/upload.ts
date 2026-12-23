import { post } from './api';

export interface Asset { id: string; kind: 'image' | 'audio'; name: string; size: number; createdAt: string; }

/** Reduce y pasa a WebP las imágenes grandes antes de subirlas: ahorra cuota y carga antes en el móvil. */
async function shrink(file: File, max: number): Promise<Blob> {
  if (file.type === 'image/gif') return file;
  let bmp: ImageBitmap;
  try { bmp = await createImageBitmap(file); } catch { return file; }
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  if (k === 1 && file.size < 400_000) return file;
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  const out = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/webp', 0.86));
  return out && out.type === 'image/webp' && (k < 1 || out.size < file.size) ? out : file;
}
export async function upload(file: File, kind: 'image' | 'audio', max = 4096): Promise<Asset> {
  const name = file.name.replace(/\.[^.]+$/, '').slice(0, 120) || 'sin nombre';
  const body = kind === 'image' ? await shrink(file, max) : file;
  return post<Asset>(`/assets?kind=${kind}&name=${encodeURIComponent(name)}`, body.type ? body : new Blob([body], { type: 'application/octet-stream' }));
}
export const mediaUrl = (id: string | null | undefined) => (id ? `/api/media/${id}` : null);
