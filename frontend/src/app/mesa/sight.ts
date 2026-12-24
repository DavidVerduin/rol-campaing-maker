import { Design, walls } from './design';
import { OBJECTS } from './design-objects';
import type { Scene } from './model';

type Seg = [number, number, number, number];
export interface Beam { x: number; y: number; r: number; path: Path2D; }
export interface Sight { dark: boolean; /** null: el DM lo ve todo. */ eyes: (Beam & { dim: number })[] | null; lights: Beam[]; }

/** Muros que tapan la vista, en píxeles y con los tramos seguidos unidos: menos trabajo por rayo. */
export function blockers(d: Design | null): Seg[] {
  if (!d) return [];
  const out: Seg[] = [], rows = new Map<string, number[]>();
  for (const w of walls(d)) {
    if (w.kind !== 'wall' && w.kind !== 'door' && w.kind !== 'secret') continue;
    if (w.y1 === w.y2 && w.x2 - w.x1 === 1) { const k = `h${w.y1}`; rows.set(k, [...(rows.get(k) ?? []), w.x1]); } else if (w.x1 === w.x2 && w.y2 - w.y1 === 1) { const k = `v${w.x1}`; rows.set(k, [...(rows.get(k) ?? []), w.y1]); } else out.push([w.x1, w.y1, w.x2, w.y2]);
  }
  for (const [k, l] of rows) { const f = +k.slice(1); l.sort((a, b) => a - b); let a = l[0], b = a + 1; const add = () => out.push(k[0] === 'h' ? [a, f, b, f] : [f, a, f, b]); for (const n of l.slice(1)) { if (n <= b) b = Math.max(b, n + 1); else { add(); a = n; b = n + 1; } } add(); }
  return out.map(([a, b, c, e]) => [d.ox + a * d.cell, d.oy + b * d.cell, d.ox + c * d.cell, d.oy + e * d.cell]);
}
/** Zona visible desde un punto: un rayo a cada esquina y otro a cada lado de ella. */
export function polygon(all: Seg[], x: number, y: number, r: number): Path2D {
  const near = all.filter(([a, b, c, d]) => Math.min(a, c) <= x + r && Math.max(a, c) >= x - r && Math.min(b, d) <= y + r && Math.max(b, d) >= y - r);
  const s: Seg[] = [...near, [x - r, y - r, x + r, y - r], [x + r, y - r, x + r, y + r], [x + r, y + r, x - r, y + r], [x - r, y + r, x - r, y - r]], ang = new Set<number>();
  for (const [a, b, c, d] of s) for (const [i, j] of [[a, b], [c, d]]) { const t = Math.atan2(j - y, i - x); ang.add(t - 1e-4); ang.add(t); ang.add(t + 1e-4); }
  const p = new Path2D();
  for (const t of [...ang].sort((a, b) => a - b)) {
    const dx = Math.cos(t), dy = Math.sin(t); let m = r * 1.5;
    for (const [a, b, c, d] of s) { const ex = c - a, ey = d - b, q = dx * ey - dy * ex; if (Math.abs(q) < 1e-9) continue; const k = ((a - x) * ey - (b - y) * ex) / q, u = ((a - x) * dy - (b - y) * dx) / q; if (k > 0 && k < m && u >= -1e-6 && u <= 1 + 1e-6) m = k; }
    p.lineTo(x + dx * m, y + dy * m);
  }
  p.closePath(); return p;
}
export function sightOf(s: Scene, dm: boolean): Sight | null {
  if (!s.light.on || (dm && !s.light.dark)) return null;
  const seg = blockers(s.design), g = s.grid.size, far = Math.hypot(s.width, s.height), d = s.design;
  const src = !s.light.dark ? [] : [...s.tokens.filter((t) => t.light > 0 && (dm || !t.hidden)).map((t) => ({ x: t.x, y: t.y, r: t.light * g })), ...(d?.objects ?? []).filter((o) => OBJECTS[o.t]?.light && !o.gm).map((o) => ({ x: d!.ox + o.x * d!.cell, y: d!.oy + o.y * d!.cell, r: OBJECTS[o.t].light! * o.s * d!.cell }))];
  return {
    dark: s.light.dark, lights: src.map((l) => ({ ...l, path: polygon(seg, l.x, l.y, l.r) })),
    eyes: dm ? null : (s.viewers ?? []).flatMap((id) => { const t = s.tokens.find((x) => x.id === id); return t ? [{ x: t.x, y: t.y, r: far, dim: Math.max(1, t.dark) * g, path: polygon(seg, t.x, t.y, far) }] : []; }),
  };
}
type G = CanvasRenderingContext2D;
/** Pinta de blanco lo que se ve ahora mismo. El contexto ya está en coordenadas del mapa. */
export function paintSeen(g: G, v: Sight, w: number, h: number) {
  const lights = () => { for (const l of v.lights) { g.save(); g.clip(l.path); const q = g.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r); q.addColorStop(0, '#fff'); q.addColorStop(0.55, '#fffd'); q.addColorStop(0.85, '#fff8'); q.addColorStop(1, '#fff0'); g.fillStyle = q; g.fillRect(l.x - l.r, l.y - l.r, l.r * 2, l.r * 2); g.restore(); } };
  if (!v.eyes) { lights(); return; }
  for (const e of v.eyes) {
    g.save(); g.clip(e.path);
    if (!v.dark) { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); }
    else { const q = g.createRadialGradient(e.x, e.y, 0, e.x, e.y, e.dim); q.addColorStop(0, '#fffc'); q.addColorStop(0.8, '#fff9'); q.addColorStop(1, '#fff0'); g.fillStyle = q; g.fillRect(e.x - e.dim, e.y - e.dim, e.dim * 2, e.dim * 2); lights(); }
    g.restore();
  }
}
/** Resplandor cálido alrededor de cada luz que alcanza a ver. */
export function paintGlow(g: G, v: Sight) {
  const one = () => { for (const l of v.lights) { g.save(); g.clip(l.path); const q = g.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r * 0.8); q.addColorStop(0, 'rgba(255,170,70,.3)'); q.addColorStop(1, 'rgba(255,120,30,0)'); g.fillStyle = q; g.fillRect(l.x - l.r, l.y - l.r, l.r * 2, l.r * 2); g.restore(); } };
  if (!v.eyes) { one(); return; }
  const p = new Path2D(); for (const e of v.eyes) p.addPath(e.path); g.save(); g.clip(p); one(); g.restore();
}
/** Memoria de lo explorado: un lienzo pequeño por escenario que sobrevive a recargar la página. */
export class Memory {
  readonly cv = document.createElement('canvas'); private readonly k: number; private timer: any; private readonly key: string;
  constructor(s: Scene, who: string, private readonly loaded: () => void) {
    this.k = Math.min(1, 480 / Math.max(s.width, s.height)); this.cv.width = Math.ceil(s.width * this.k); this.cv.height = Math.ceil(s.height * this.k); this.key = `explorado:${s.id}:${who}`;
    try { const v = localStorage.getItem(this.key); if (v) { const i = new Image(); i.onload = () => { this.cv.getContext('2d')!.drawImage(i, 0, 0, this.cv.width, this.cv.height); this.loaded(); }; i.src = v; } } catch { /* sin almacenamiento */ }
  }
  add(v: Sight, w: number, h: number) { const g = this.cv.getContext('2d')!; g.setTransform(this.k, 0, 0, this.k, 0, 0); paintSeen(g, v, w, h); clearTimeout(this.timer); this.timer = setTimeout(() => { try { localStorage.setItem(this.key, this.cv.toDataURL()); } catch { /* lleno o sin permiso */ } }, 600); }
}
