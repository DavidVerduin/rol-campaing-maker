import { UNKNOWN, VOID, TERRAIN } from './design.js';
import { seen } from './fog.js';

/** Casillas que ilumina cada objeto del mapa. El mismo dato está en `frontend/src/app/mesa/design-objects.ts`. */
export const OBJECT_LIGHT = { chimenea: 6, antorcha: 8, hoguera: 8, brasero: 8, vela: 2, cristal: 4 };
export const DEFAULT_LIGHT = { on: false, dark: false };
export const parseLight = (v) => ({ on: v?.on === true, dark: v?.dark === true });

/** Igual que `autoWall` en `frontend/src/app/mesa/design.ts`. */
export function autoWall(a, b) {
  if (a === b) return false;
  if (!a || !b) { const t = a || b; return TERRAIN[t] === 'in' || t === 'c'; }
  const cls = (t) => (t === VOID ? 'void' : TERRAIN[t]), p = cls(a), q = cls(b);
  if (a === UNKNOWN || b === UNKNOWN || p === q) return false;
  return (p === 'void' && q !== 'out') || (q === 'void' && p !== 'out') || (p === 'in' && q === 'out') || (p === 'out' && q === 'in');
}
const BLOCK = new Set(['wall', 'door', 'secret']);
/** Segmentos que tapan la vista, en píxeles. */
export function blockers(d) {
  if (!d) return [];
  const out = [], at = (x, y) => (x < 0 || y < 0 || x >= d.cols || y >= d.rows ? '' : d.cells[y * d.cols + x]), px = (x) => d.ox + x * d.cell, py = (y) => d.oy + y * d.cell;
  for (let y = 0; y <= d.rows; y++) for (let x = 0; x <= d.cols; x++) {
    if (x < d.cols && BLOCK.has(d.edges[`h:${x}:${y}`] ?? (autoWall(at(x, y), at(x, y - 1)) ? 'wall' : ''))) out.push([px(x), py(y), px(x + 1), py(y)]);
    if (y < d.rows && BLOCK.has(d.edges[`v:${x}:${y}`] ?? (autoWall(at(x, y), at(x - 1, y)) ? 'wall' : ''))) out.push([px(x), py(y), px(x), py(y + 1)]);
  }
  for (const [x1, y1, x2, y2] of d.lines) out.push([px(x1), py(y1), px(x2), py(y2)]);
  return out;
}
const side = (ax, ay, bx, by, cx, cy) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
export const clearLine = (walls, ax, ay, bx, by) => !walls.some(([x1, y1, x2, y2]) => side(ax, ay, bx, by, x1, y1) * side(ax, ay, bx, by, x2, y2) <= 0 && side(x1, y1, x2, y2, ax, ay) * side(x1, y1, x2, y2, bx, by) < 0);

const cache = new Map();
const wallsOf = (s) => { const c = cache.get(s.id), key = JSON.stringify(s.design); if (c?.key === key) return c.walls; if (cache.size > 50) cache.clear(); const walls = blockers(s.design); cache.set(s.id, { key, walls }); return walls; };

/** Quién mira por esta persona: sus personajes o, si no tiene ninguno en el escenario, los del grupo. */
export function viewersOf(s, userId) { const pcs = s.tokens.filter((t) => t.kind === 'pc' && !t.hidden), own = pcs.filter((t) => t.ownerId && t.ownerId === userId); return own.length ? own : pcs; }

/** ¿Puede esta persona ver una ficha? Devuelve la pregunta ya preparada para hacerla muchas veces. */
export function sightFor(s, userId) {
  if (s.kind === 'talk') return (t) => !t.hidden;
  if (!s.light.on) return (t, x = t.x, y = t.y) => t.ownerId === userId || seen(s.fog, t, x, y);
  const walls = wallsOf(s), eyes = viewersOf(s, userId), g = s.grid.size, d = s.design;
  const lights = s.light.dark ? [...s.tokens.filter((t) => t.light > 0 && !t.hidden).map((t) => [t.x, t.y, t.light * g]), ...(d?.objects ?? []).filter((o) => OBJECT_LIGHT[o.t] && !o.gm).map((o) => [d.ox + o.x * d.cell, d.oy + o.y * d.cell, OBJECT_LIGHT[o.t] * o.s * d.cell])] : [];
  const lit = (x, y) => lights.some(([lx, ly, r]) => Math.hypot(lx - x, ly - y) <= r && clearLine(walls, lx, ly, x, y));
  const point = (x, y) => { let l; return eyes.some((e) => clearLine(walls, e.x, e.y, x, y) && (!s.light.dark || Math.hypot(e.x - x, e.y - y) <= Math.max(e.dark, 1) * g || (l ??= lit(x, y)))); };
  return (t, x = t.x, y = t.y) => {
    if (t.ownerId === userId) return true;
    if (!seen(s.fog, t, x, y)) return false;
    if (t.kind === 'pc') return true; // el grupo sabe siempre dónde está cada uno
    const r = t.size * g * 0.36; return [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].some(([a, b]) => point(x + a, y + b));
  };
}
