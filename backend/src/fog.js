import { need, num, oneOf } from './lib/util.js';

/**
 * Niebla: trazos en orden sobre un escenario tapado. Cada uno descubre (`show`) o tapa; manda el último que cubre un punto.
 *   {t:'rect', x, y, w, h, show}   {t:'brush', p:[x1,y1,x2,y2…], r, show}
 */
const MAX_OPS = 600, MAX_POINTS = 400;
export function parseOp(v) {
  need(v && typeof v === 'object', 'Trazo no válido');
  const t = oneOf(v.t, 'Trazo', ['rect', 'brush']), show = v.show !== false, c = (n, k) => Math.round(num(n, k, { min: -20000, max: 40000 }));
  if (t === 'rect') return { t, x: c(v.x, 'x'), y: c(v.y, 'y'), w: Math.round(num(v.w, 'Ancho', { min: 1, max: 40000 })), h: Math.round(num(v.h, 'Alto', { min: 1, max: 40000 })), show };
  need(Array.isArray(v.p) && v.p.length >= 2 && v.p.length % 2 === 0 && v.p.length <= MAX_POINTS * 2, 'Trazo demasiado largo');
  return { t, p: v.p.map((n) => c(n, 'Punto')), r: Math.round(num(v.r, 'Grosor', { min: 2, max: 3000 })), show };
}
const seg = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, k = l ? Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / l)) : 0; return (px - ax - k * dx) ** 2 + (py - ay - k * dy) ** 2; };
const covers = (o, x, y) => {
  if (o.t === 'rect') return x >= o.x && y >= o.y && x <= o.x + o.w && y <= o.y + o.h;
  for (let i = 0; i < o.p.length; i += 2) { const j = Math.max(0, i - 2); if (seg(x, y, o.p[j], o.p[j + 1], o.p[i], o.p[i + 1]) <= o.r * o.r) return true; }
  return false;
};
export function clear(fog, x, y) {
  if (!fog.on) return true;
  for (let i = fog.ops.length - 1; i >= 0; i--) if (covers(fog.ops[i], x, y)) return fog.ops[i].show;
  return false;
}
/** Lo que un jugador puede ver: nada oculto ni bajo la niebla. Las fichas de jugadores se ven siempre. */
export const seen = (fog, t, x = t.x, y = t.y) => !t.hidden && (t.kind === 'pc' || clear(fog, x, y));

export function changeFog(fog, b, s) {
  const f = { on: b.on === undefined ? fog.on : b.on === true, ops: fog.ops };
  if (b.reset !== undefined) f.ops = oneOf(b.reset, 'Niebla', ['show', 'hide']) === 'hide' ? [] : [{ t: 'rect', x: 0, y: 0, w: s.width, h: s.height, show: true }];
  if (b.undo) f.ops = f.ops.slice(0, -1);
  if (b.add) {
    const o = parseOp(b.add);
    // Un rectángulo que lo cubre todo hace inútil lo anterior.
    f.ops = o.t === 'rect' && o.x <= 0 && o.y <= 0 && o.x + o.w >= s.width && o.y + o.h >= s.height ? [o] : [...f.ops, o];
    need(f.ops.length <= MAX_OPS, 'Demasiados trazos de niebla: usa «Tapar todo» o «Descubrir todo» para empezar de nuevo');
  }
  return f;
}
