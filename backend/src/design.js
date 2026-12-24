import { need, num, oneOf, text } from './lib/util.js';

/**
 * Mapa dibujado de un escenario. Todo se mide en casillas de `cell` píxeles desde (ox, oy).
 *   cells: un carácter por casilla (ver TERRAIN), por filas
 *   edges: {"h:x:y": tipo} borde superior de la casilla x,y; {"v:x:y": tipo} borde izquierdo
 *   lines: [[x1,y1,x2,y2]] muros libres (sirven para calcar los de una imagen)
 *   objects: [{t,x,y,r,s,gm?}]   labels: [{text,x,y,s,gm?}]
 */
export const VOID = '.', UNKNOWN = '?';
/** Clase de cada terreno. El muro aparece solo donde el interior toca el exterior, y donde un interior o una cueva tocan el vacío. */
export const TERRAIN = { s: 'in', w: 'in', t: 'in', k: 'in', c: 'mid', a: 'mid', l: 'mid', g: 'out', d: 'out', n: 'out', i: 'out', r: 'out', m: 'out' };
export const EDGES = ['wall', 'door', 'open', 'secret', 'window', 'gap'];
export const STYLES = ['clasico', 'pergamino', 'cripta', 'infernal'];
export const OBJECTS = ['mesa', 'mesaredonda', 'silla', 'banco', 'cama', 'barril', 'caja', 'cofre', 'estanteria', 'alfombra', 'barra', 'chimenea', 'antorcha', 'hoguera', 'brasero', 'vela', 'cristal', 'columna', 'estatua', 'altar', 'escalera', 'caracol', 'pozo', 'fuente', 'sarcofago', 'huesos', 'telarana', 'trampa', 'caldero', 'yunque', 'armas', 'trono', 'arbol', 'pino', 'arbusto', 'roca', 'tronco', 'seta', 'tienda', 'carro', 'barca', 'circulo'];
export const MAX_SIDE = 100;

const EDGE = /^[hv]:(\d{1,3}):(\d{1,3})$/, CELLS = new RegExp(`^[${Object.keys(TERRAIN).join('')}\\${VOID}]*$`);
const r2 = (n) => Math.round(n * 100) / 100;

export function parseDesign(v) {
  if (v === null) return null;
  need(v && typeof v === 'object', 'Mapa no válido');
  const side = (n, name) => num(n, name, { min: 1, max: MAX_SIDE, integer: true }), cols = side(v.cols, 'Columnas'), rows = side(v.rows, 'Filas');
  need(typeof v.cells === 'string' && v.cells.length === cols * rows && CELLS.test(v.cells), 'Terreno no válido');
  const list = (x, max, name) => { need(x === undefined || (Array.isArray(x) && x.length <= max && x.every((o) => o && typeof o === 'object')), `${name}: máximo ${max}`); return x ?? []; };
  const at = (n, max) => r2(num(n, 'Posición', { min: -1, max: max + 1 }));
  const edges = {}, entries = Object.entries(v.edges ?? {}); need(entries.length <= 6000, 'Demasiados muros');
  for (const [k, kind] of entries) {
    const m = EDGE.exec(k); need(m && Number(m[1]) <= cols && Number(m[2]) <= rows, 'Muro no válido');
    edges[k] = oneOf(kind, 'Muro', EDGES);
  }
  return {
    cell: num(v.cell, 'Casilla', { min: 15, max: 500 }), ox: num(v.ox, 'Origen', { min: -500, max: 0, def: 0 }), oy: num(v.oy, 'Origen', { min: -500, max: 0, def: 0 }), cols, rows, cells: v.cells, style: oneOf(v.style, 'Acabado', STYLES, 'clasico'), show: v.show !== false, edges,
    lines: list(v.lines, 800, 'Muros').map((l) => { need(Array.isArray(l) && l.length === 4, 'Muro no válido'); return [at(l[0], cols), at(l[1], rows), at(l[2], cols), at(l[3], rows)]; }),
    objects: list(v.objects, 600, 'Objetos').map((o) => ({ t: oneOf(o.t, 'Objeto', OBJECTS), x: at(o.x, cols), y: at(o.y, rows), r: ((Math.round(num(o.r, 'Giro', { def: 0, min: -3600, max: 3600 })) % 360) + 360) % 360, s: r2(num(o.s, 'Tamaño', { def: 1, min: 0.3, max: 6 })), ...(o.gm ? { gm: true } : {}) })),
    labels: list(v.labels, 100, 'Rótulos').map((l) => ({ text: text(l.text, 'Rótulo', { min: 1, max: 60 }), x: at(l.x, cols), y: at(l.y, rows), s: r2(num(l.s, 'Tamaño', { def: 0.5, min: 0.2, max: 4 })), ...(l.gm ? { gm: true } : {}) })),
  };
}

const SUB = 4; // muestras por lado de casilla
/** Casillas con algo a la vista, más una de margen para que los muros del borde se dibujen bien. */
export function clearCells(fog, d) {
  const W = d.cols * SUB, H = d.rows * SUB, k = d.cell / SUB, seen = new Uint8Array(W * H);
  const each = (x1, y1, x2, y2, fn) => {
    const a = Math.max(0, Math.floor((x1 - d.ox) / k)), b = Math.min(W - 1, Math.ceil((x2 - d.ox) / k)), c = Math.max(0, Math.floor((y1 - d.oy) / k)), e = Math.min(H - 1, Math.ceil((y2 - d.oy) / k));
    for (let y = c; y <= e; y++) for (let x = a; x <= b; x++) if (fn((x + 0.5) * k + d.ox, (y + 0.5) * k + d.oy)) seen[y * W + x] = fn.v;
  };
  for (const o of fog.ops) {
    if (o.t === 'rect') { const f = (x, y) => x >= o.x && y >= o.y && x <= o.x + o.w && y <= o.y + o.h; f.v = o.show ? 1 : 0; each(o.x, o.y, o.x + o.w, o.y + o.h, f); continue; }
    for (let i = 0; i < o.p.length; i += 2) {
      const j = Math.max(0, i - 2), ax = o.p[j], ay = o.p[j + 1], dx = o.p[i] - ax, dy = o.p[i + 1] - ay, l = dx * dx + dy * dy;
      const f = (x, y) => { const q = l ? Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / l)) : 0; return (x - ax - q * dx) ** 2 + (y - ay - q * dy) ** 2 <= o.r * o.r; }; f.v = o.show ? 1 : 0;
      each(Math.min(ax, o.p[i]) - o.r, Math.min(ay, o.p[i + 1]) - o.r, Math.max(ax, o.p[i]) + o.r, Math.max(ay, o.p[i + 1]) + o.r, f);
    }
  }
  const out = new Uint8Array(d.cols * d.rows);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (seen[y * W + x]) {
    const cx = Math.floor(x / SUB), cy = Math.floor(y / SUB);
    for (let j = Math.max(0, cy - 1); j <= Math.min(d.rows - 1, cy + 1); j++) for (let i = Math.max(0, cx - 1); i <= Math.min(d.cols - 1, cx + 1); i++) out[j * d.cols + i] = 1;
    x = (cx + 1) * SUB - 1; // una muestra por casilla y fila basta
  }
  return out;
}

/** Lo que recibe un jugador: sin objetos ni rótulos del DM, las puertas secretas como muro y nada bajo la niebla. */
export function playerDesign(d, fog) {
  if (!d) return null;
  const mask = fog.on ? clearCells(fog, d) : null;
  const on = (x, y) => !mask || (x >= 0 && y >= 0 && x < d.cols && y < d.rows && mask[y * d.cols + x] === 1), near = (o) => on(Math.floor(o.x), Math.floor(o.y));
  const edges = {};
  for (const [k, v] of Object.entries(d.edges)) {
    const [t, x, y] = k.split(':'), i = Number(x), j = Number(y);
    if (on(i, j) || (t === 'h' ? on(i, j - 1) : on(i - 1, j))) edges[k] = v === 'secret' ? 'wall' : v;
  }
  return {
    ...d, edges, cells: mask ? [...d.cells].map((c, i) => (mask[i] ? c : UNKNOWN)).join('') : d.cells,
    lines: d.lines.filter((l) => !mask || on(Math.floor(l[0]), Math.floor(l[1])) || on(Math.floor(l[2]), Math.floor(l[3])) || on(Math.floor((l[0] + l[2]) / 2), Math.floor((l[1] + l[3]) / 2))),
    objects: d.objects.filter((o) => !o.gm && near(o)), labels: d.labels.filter((o) => !o.gm && near(o)),
  };
}
