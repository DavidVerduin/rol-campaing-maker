/** Mapa dibujado: el mismo formato que valida `backend/src/design.js`. Se mide en casillas desde (ox, oy). */
export type EdgeKind = 'wall' | 'door' | 'open' | 'secret' | 'window' | 'gap';
export type StyleId = 'clasico' | 'pergamino' | 'cripta' | 'infernal';
export interface MapObject { t: string; x: number; y: number; r: number; s: number; gm?: boolean; }
export interface MapLabel { text: string; x: number; y: number; s: number; gm?: boolean; }
export interface Design { cell: number; ox: number; oy: number; cols: number; rows: number; cells: string; style: StyleId; show: boolean; edges: Record<string, EdgeKind>; lines: number[][]; objects: MapObject[]; labels: MapLabel[]; }
export interface Wall { x1: number; y1: number; x2: number; y2: number; kind: EdgeKind; rough: boolean; }

export const VOID = '.', UNKNOWN = '?', MAX_SIDE = 100;
type Cls = 'in' | 'mid' | 'out' | 'void' | '?';
export const TERRAINS: { id: string; name: string; cls: 'in' | 'mid' | 'out' }[] = [
  { id: 's', name: 'Losas', cls: 'in' }, { id: 'w', name: 'Madera', cls: 'in' }, { id: 't', name: 'Baldosa', cls: 'in' }, { id: 'k', name: 'Alfombra', cls: 'in' }, { id: 'c', name: 'Cueva', cls: 'mid' }, { id: 'a', name: 'Agua', cls: 'mid' }, { id: 'l', name: 'Lava', cls: 'mid' },
  { id: 'g', name: 'Hierba', cls: 'out' }, { id: 'd', name: 'Tierra', cls: 'out' }, { id: 'r', name: 'Adoquín', cls: 'out' }, { id: 'n', name: 'Arena', cls: 'out' }, { id: 'i', name: 'Nieve', cls: 'out' }, { id: 'm', name: 'Pantano', cls: 'out' },
];
export const STYLES: { id: StyleId; name: string; hint: string }[] = [
  { id: 'clasico', name: 'Clásico', hint: 'Colores naturales' }, { id: 'pergamino', name: 'Pergamino', hint: 'Mapa a tinta' }, { id: 'cripta', name: 'Cripta', hint: 'Frío y oscuro' }, { id: 'infernal', name: 'Infernal', hint: 'Brasas y ceniza' },
];
const CLS: Record<string, Cls> = { [VOID]: 'void', [UNKNOWN]: '?', ...Object.fromEntries(TERRAINS.map((t) => [t.id, t.cls])) };

export const blank = (cols = 24, rows = 18, cell = 70, fill = VOID): Design => ({ cell, ox: 0, oy: 0, cols, rows, cells: fill.repeat(cols * rows), style: 'clasico', show: true, edges: {}, lines: [], objects: [], labels: [] });
export const cellAt = (d: Design, x: number, y: number) => (x < 0 || y < 0 || x >= d.cols || y >= d.rows ? '' : d.cells[y * d.cols + x]);
/** ¿Sale muro solo entre estas dos casillas? Fuera del mapa ('') solo lo pide el interior y la cueva. */
export function autoWall(a: string, b: string): boolean {
  if (a === b) return false;
  if (!a || !b) { const t = a || b; return CLS[t] === 'in' || t === 'c'; }
  const p = CLS[a], q = CLS[b]; if (p === '?' || q === '?' || p === q) return false;
  return (p === 'void' && q !== 'out') || (q === 'void' && p !== 'out') || (p === 'in' && q === 'out') || (p === 'out' && q === 'in');
}
/** Todos los muros y puertas: los que salen solos, los puestos a mano y los trazos libres. */
export function walls(d: Design): Wall[] {
  const out: Wall[] = [];
  for (let y = 0; y <= d.rows; y++) for (let x = 0; x <= d.cols; x++) {
    const c = cellAt(d, x, y);
    for (const h of [true, false]) {
      if (h ? x === d.cols : y === d.rows) continue;
      const o = h ? cellAt(d, x, y - 1) : cellAt(d, x - 1, y), kind = d.edges[`${h ? 'h' : 'v'}:${x}:${y}`] ?? (autoWall(c, o) ? 'wall' : undefined);
      if (kind) out.push({ x1: x, y1: y, x2: h ? x + 1 : x, y2: h ? y : y + 1, kind, rough: c === 'c' || o === 'c' });
    }
  }
  for (const [x1, y1, x2, y2] of d.lines) out.push({ x1, y1, x2, y2, kind: 'wall', rough: false });
  return out;
}
/** Borde de casilla más cercano a un punto. */
export function edgeNear(d: Design, x: number, y: number): string {
  const cx = Math.min(d.cols - 1, Math.max(0, Math.floor(x))), cy = Math.min(d.rows - 1, Math.max(0, Math.floor(y))), fx = x - cx, fy = y - cy;
  const m = Math.min(fx, fy, 1 - fx, 1 - fy);
  return m === fy ? `h:${cx}:${cy}` : m === fx ? `v:${cx}:${cy}` : m === 1 - fy ? `h:${cx}:${cy + 1}` : `v:${cx + 1}:${cy}`;
}
export function edgeLine(k: string): [number, number, number, number] { const [t, a, b] = k.split(':'), x = +a, y = +b; return t === 'h' ? [x, y, x + 1, y] : [x, y, x, y + 1]; }
/** Bordes que recorre un trazo recto entre dos vértices; null si no va por la cuadrícula. */
export function edgesAlong(x1: number, y1: number, x2: number, y2: number): string[] | null {
  if (![x1, y1, x2, y2].every(Number.isInteger) || (x1 !== x2 && y1 !== y2)) return null;
  const out: string[] = [];
  if (y1 === y2) for (let x = Math.min(x1, x2); x < Math.max(x1, x2); x++) out.push(`h:${x}:${y1}`); else for (let y = Math.min(y1, y2); y < Math.max(y1, y2); y++) out.push(`v:${x1}:${y}`);
  return out;
}
export function setCells(d: Design, fn: (x: number, y: number) => boolean, t: string): Design {
  const a = [...d.cells]; let ch = false;
  for (let y = 0; y < d.rows; y++) for (let x = 0; x < d.cols; x++) if (a[y * d.cols + x] !== t && fn(x, y)) { a[y * d.cols + x] = t; ch = true; }
  return ch ? { ...d, cells: a.join('') } : d;
}
/** Rellena la zona continua del mismo terreno, sin cruzar muros ni puertas puestos a mano. */
export function flood(d: Design, x: number, y: number, t: string): Design {
  const from = cellAt(d, x, y); if (!from || from === t) return d;
  const a = [...d.cells], st = [[x, y]];
  while (st.length) {
    const [i, j] = st.pop()!; if (i < 0 || j < 0 || i >= d.cols || j >= d.rows || a[j * d.cols + i] !== from) continue;
    a[j * d.cols + i] = t; const free = (k: string) => !d.edges[k] || d.edges[k] === 'gap';
    if (free(`v:${i}:${j}`)) st.push([i - 1, j]); if (free(`v:${i + 1}:${j}`)) st.push([i + 1, j]); if (free(`h:${i}:${j}`)) st.push([i, j - 1]); if (free(`h:${i}:${j + 1}`)) st.push([i, j + 1]);
  }
  return { ...d, cells: a.join('') };
}
/** Cambia el tamaño conservando lo dibujado desde la esquina superior izquierda. */
export function resize(d: Design, cols: number, rows: number): Design {
  // El terreno nuevo continúa el que predomina si el mapa es exterior; si no, queda vacío.
  const n: Record<string, number> = {}; for (const c of d.cells) n[c] = (n[c] ?? 0) + 1;
  const top = Object.entries(n).sort((a, b) => b[1] - a[1])[0][0], fill = CLS[top] === 'out' ? top : VOID; let cells = '';
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) cells += cellAt(d, x, y) || fill;
  const ok = (o: { x: number; y: number }) => o.x <= cols && o.y <= rows;
  return { ...d, cols, rows, cells, edges: Object.fromEntries(Object.entries(d.edges).filter(([k]) => { const [, , x2, y2] = edgeLine(k); return x2 <= cols && y2 <= rows; })), lines: d.lines.filter((l) => Math.max(l[0], l[2]) <= cols && Math.max(l[1], l[3]) <= rows), objects: d.objects.filter(ok), labels: d.labels.filter(ok) };
}
/** Generador con semilla: el mismo número da siempre el mismo dibujo. */
export function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
