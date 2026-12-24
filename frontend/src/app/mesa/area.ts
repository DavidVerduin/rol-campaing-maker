import type { Grid, Token } from './model';

export type Shape = 'cone' | 'sphere' | 'cube' | 'line';
type P = { x: number; y: number };
/** Plantilla de área. Origen en píxeles del mapa, ángulo en radianes y tamaño `n` en casillas. */
export interface Area { by: string; name: string; dm: boolean; shape: Shape; x: number; y: number; a: number; n: number; }
export const SHAPES: { id: Shape; label: string; hint: string }[] = [
  { id: 'cone', label: 'Cono', hint: 'Arrastra desde quien lo lanza hacia donde apunta.' }, { id: 'sphere', label: 'Esfera', hint: 'Arrastra desde el centro hacia fuera.' },
  { id: 'cube', label: 'Cubo', hint: 'Arrastra de una esquina a la contraria.' }, { id: 'line', label: 'Línea', hint: 'Arrastra desde quien la lanza hacia donde apunta.' },
];
const COLORS = ['#6fb0d8', '#b195e0', '#7fd6a0', '#f08a72', '#eb9bc8', '#7fd6d0'];
/** Cada persona, siempre el mismo color. */
export const areaColor = (a: Area) => (a.dm ? '#dfab48' : COLORS[[...a.by].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % COLORS.length]);
const quad = (a: number) => ({ x: Math.cos(a) < -1e-9 ? -1 : 1, y: Math.sin(a) < -1e-9 ? -1 : 1 });

/** Punto de la cuadrícula desde el que nace: la línea, del centro de una casilla; el cubo, de una esquina; el resto, de lo que quede más cerca. */
export function origin(g: Grid, s: Shape, p: P): P {
  if (g.type !== 'square') return p;
  const near = (h: number) => ({ x: (Math.round((p.x - g.ox) / g.size - h) + h) * g.size + g.ox, y: (Math.round((p.y - g.oy) / g.size - h) + h) * g.size + g.oy }), mid = near(0.5), cor = near(0), d = (q: P) => Math.hypot(q.x - p.x, q.y - p.y);
  return s === 'line' ? mid : s === 'cube' ? cor : d(mid) <= d(cor) ? mid : cor;
}
/** Tamaño y dirección según se arrastra, en casillas enteras: todas las áreas de 5e son múltiplos de 1,5 m. */
export function stretch(g: Grid, s: Shape, o: P, p: P): { a: number; n: number } {
  const x = (p.x - o.x) / g.size, y = (p.y - o.y) / g.size;
  return { a: Math.atan2(y, x), n: Math.min(60, Math.max(1, Math.round(s === 'cube' ? Math.max(Math.abs(x), Math.abs(y)) : Math.hypot(x, y)))) };
}
export function areaPath(a: Area, g: Grid): string {
  const n = a.n * g.size, c = Math.cos(a.a), s = Math.sin(a.a), at = (u: number, v: number) => `${(a.x + u * c - v * s).toFixed(1)} ${(a.y + u * s + v * c).toFixed(1)}`;
  if (a.shape === 'sphere') return `M${a.x - n} ${a.y}a${n} ${n} 0 1 0 ${2 * n} 0a${n} ${n} 0 1 0 ${-2 * n} 0Z`;
  if (a.shape === 'cube') { const q = quad(a.a); return `M${a.x} ${a.y}h${n * q.x}v${n * q.y}h${-n * q.x}Z`; }
  if (a.shape === 'cone') return `M${at(0, 0)}L${at(n, n / 2)}L${at(n, -n / 2)}Z`;
  const w = g.size / 2; return `M${at(0, w)}L${at(n, w)}L${at(n, -w)}L${at(0, -w)}Z`;
}
/** Sitio del rótulo: por donde pesa la figura. */
export function areaSpot(a: Area, g: Grid): P {
  if (a.shape === 'sphere') return { x: a.x, y: a.y };
  if (a.shape === 'cube') { const q = quad(a.a); return { x: a.x + (q.x * a.n * g.size) / 2, y: a.y + (q.y * a.n * g.size) / 2 }; }
  const u = a.n * g.size * (a.shape === 'cone' ? 0.68 : 0.5); return { x: a.x + Math.cos(a.a) * u, y: a.y + Math.sin(a.a) * u };
}
export function inside(a: Area, g: Grid, p: P): boolean {
  const x = (p.x - a.x) / g.size, y = (p.y - a.y) / g.size, e = 0.01;
  if (a.shape === 'sphere') return Math.hypot(x, y) <= a.n + e;
  if (a.shape === 'cube') { const q = quad(a.a), X = x * q.x, Y = y * q.y; return X > -e && Y > -e && X < a.n + e && Y < a.n + e; }
  const u = x * Math.cos(a.a) + y * Math.sin(a.a), v = Math.abs(y * Math.cos(a.a) - x * Math.sin(a.a));
  if (u < 0.25 || u > a.n + e) return false; // quien la lanza queda fuera
  return a.shape === 'cone' ? v <= u / 2 + e : v <= 0.5 + e;
}
/** Una criatura está dentro si lo está el centro de alguna de sus casillas. */
export function reached(a: Area, g: Grid, t: Pick<Token, 'x' | 'y' | 'size'>): boolean {
  const k = Math.max(1, Math.round(t.size));
  for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) if (inside(a, g, { x: t.x + (i - (k - 1) / 2) * g.size, y: t.y + (j - (k - 1) / 2) * g.size })) return true;
  return false;
}
