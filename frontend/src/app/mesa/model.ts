export interface Grid { type: 'square' | 'hex' | 'none'; size: number; ox: number; oy: number; color: string; opacity: number; snap: boolean; unit: number; }
export interface Bar { label: string; value: number; max: number; color: string; visible: boolean; }
export type Kind = 'pc' | 'npc' | 'enemy';
export interface Token { id: string; sceneId: string; characterId: string | null; ownerId: string | null; linked: boolean; kind: Kind; name: string; imageId: string | null; /** Imagen de detalle; siempre hay una. */ detailId: string; /** Puesta a mano en esta ficha (solo lo sabe el DM). */ detailSet?: boolean; x: number; y: number; size: number; hidden: boolean; bars: Bar[]; conditions: string[]; /** Casillas que ilumina. */ light: number; /** Casillas que ve a oscuras. */ dark: number; }
export type FogOp = { t: 'rect'; x: number; y: number; w: number; h: number; show: boolean } | { t: 'brush'; p: number[]; r: number; show: boolean };
/** Lo que haría cada botón del historial del combate; null, si no hay nada que hacer. */
export interface History { undo: string | null; redo: string | null; again: string | null; }
export interface Combat { /** Combate fácil. */ easy?: boolean; /** Falta que el DM tire la iniciativa de todos. */ wait?: boolean; /** A quién apunta quien tiene el turno. */ aim?: string[]; round: number; current: string | null; order: { id: string; init: number | null }[]; }
import type { Design } from './design';
export interface Scene { light: { on: boolean; dark: boolean }; /** Fichas por cuyos ojos se mira (solo jugadores). */ viewers?: string[]; design: Design | null; combat: Combat | null; /** Solo el DM, durante un combate. */ history?: History; fog: { on: boolean; ops: FogOp[] }; id: string; campaignId: string; /** Mapa o diálogo. En un diálogo, las fichas son los participantes y `mapId`, el fondo. */ kind: 'map' | 'talk'; /** Ficha que habla. */ speakerId: string | null; name: string; notes: string; mapId: string | null; width: number; height: number; grid: Grid; tokens: Token[]; }
export interface SceneItem { id: string; kind: 'map' | 'talk'; name: string; mapId: string | null; tokens: number; design?: Design | null; }

export const KINDS: Record<Kind, { label: string; color: string }> = {
  pc: { label: 'Jugador', color: '#6fb0d8' }, npc: { label: 'PNJ', color: '#6dbb85' }, enemy: { label: 'Enemigo', color: '#e0705c' },
};
export const BAR_COLORS = ['#d9534a', '#4c8fd0', '#4fa56b', '#d09a35', '#9874d6'];
export const CONDITIONS = ['Agarrado', 'Apresado', 'Asustado', 'Aturdido', 'Cansancio', 'Cegado', 'Concentración', 'Derribado', 'Ensordecido', 'Envenenado', 'Hechizado', 'Incapacitado', 'Inconsciente', 'Invisible', 'Paralizado', 'Petrificado'];

const S3 = Math.sqrt(3);
/** Centro de la casilla más cercana. Los hexágonos tienen la punta arriba y `size` es su ancho. */
export function snap(g: Grid, x: number, y: number, tokenSize = 1): { x: number; y: number } {
  if (g.type === 'none' || !g.snap) return { x, y };
  if (g.type === 'square') {
    const half = Math.round(tokenSize) % 2 === 0 && tokenSize >= 1 ? 0 : 0.5; // las de 2×2 se centran en un vértice
    const f = (v: number, o: number) => (Math.round((v - o) / g.size - half) + half) * g.size + o;
    return { x: f(x, g.ox), y: f(y, g.oy) };
  }
  const R = g.size / S3, j0 = Math.floor((y - g.oy - R) / (1.5 * R));
  let best = { x, y }, d = Infinity;
  for (const j of [j0, j0 + 1]) {
    const off = Math.abs(j) % 2 ? 0 : g.size / 2, cy = g.oy + R + 1.5 * R * j;
    const cx = Math.round((x - g.ox - off) / g.size) * g.size + off + g.ox, q = (cx - x) ** 2 + (cy - y) ** 2;
    if (q < d) { d = q; best = { x: cx, y: cy }; }
  }
  return best;
}
/** Distancia en casillas: diagonal = 1 en cuadrados (regla básica de 5e); ejes cúbicos en hexágonos. */
export function cells(g: Grid, a: { x: number; y: number }, b: { x: number; y: number }): number {
  const dx = Math.abs(a.x - b.x) / g.size, dy = Math.abs(a.y - b.y);
  if (g.type === 'none') return Math.hypot(dx, dy / g.size);
  if (g.type === 'square') return Math.round(Math.max(dx, dy / g.size));
  const r = dy / ((1.5 * g.size) / S3);
  return Math.round(r + Math.max(0, dx - r / 2));
}
/** Distancia tal y como se dice en la mesa: «4,5 m · 3 casillas». */
export function far(g: Grid, a: { x: number; y: number }, b: { x: number; y: number }): string {
  const n = cells(g, a, b), m = `${(n * g.unit).toLocaleString('es', { maximumFractionDigits: 1 })} m`; return g.type === 'none' ? m : `${m} · ${n} ${n === 1 ? 'casilla' : 'casillas'}`;
}
/** Flecha de `a` a `b` que se para en el borde de la ficha (radio `r`); `c` es el lado de la casilla. */
export function arrow(a: { x: number; y: number }, b: { x: number; y: number }, r: number, c: number): { line: string; head: string } {
  const l = Math.hypot(b.x - a.x, b.y - a.y), u = { x: (b.x - a.x) / l, y: (b.y - a.y) / l }, end = l - Math.min(r, l * 0.35), h = Math.min(c * 0.36, end * 0.6), at = (d: number, s = 0) => `${(a.x + u.x * d - u.y * s).toFixed(1)} ${(a.y + u.y * d + u.x * s).toFixed(1)}`;
  return { line: `M${at(0)}L${at(end - h * 0.8)}`, head: `M${at(end)}L${at(end - h, h * 0.6)}L${at(end - h, -h * 0.6)}Z` };
}
export function gridPattern(g: Grid): { w: number; h: number; d: string } {
  const s = g.size;
  if (g.type !== 'hex') return { w: s, h: s, d: `M0 ${s}V0H${s}` };
  const R = s / S3;
  return { w: s, h: 3 * R, d: `M${s / 2} 0L${s} ${R / 2}V${1.5 * R}L${s / 2} ${2 * R}L0 ${1.5 * R}V${R / 2}ZM${s / 2} ${2 * R}V${3 * R}` };
}
/** Sitio libre más cercano a `c` para una ficha nueva: busca en anillos alrededor. */
export function freeSpot(s: Scene, c: { x: number; y: number }, size = 1): { x: number; y: number } {
  const g = s.grid.size, busy = (p: { x: number; y: number }) => s.tokens.some((t) => Math.hypot(t.x - p.x, t.y - p.y) < ((t.size + size) / 2) * g * 0.9);
  const inside = (p: { x: number; y: number }) => p.x > 0 && p.y > 0 && p.x < s.width && p.y < s.height;
  for (let r = 0; r < 12; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) {
    if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
    const p = snap(s.grid, c.x + i * g, c.y + j * g, size);
    if (inside(p) && !busy(p)) return p;
  }
  return snap(s.grid, Math.min(s.width, Math.max(0, c.x)), Math.min(s.height, Math.max(0, c.y)), size);
}
