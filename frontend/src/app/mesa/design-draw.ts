import { cellAt, Design, MapObject, rng, StyleId, TERRAINS, VOID, UNKNOWN, Wall, walls } from './design';
import { OBJECTS, Paint } from './design-objects';

type G = CanvasRenderingContext2D;
type RGB = [number, number, number];
const rgb = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
const mix = (a: RGB, b: RGB, k: number): RGB => a.map((v, i) => v + (b[i] - v) * k) as RGB;
const lum = ([r, g, b]: RGB) => (r * 0.3 + g * 0.59 + b * 0.11) / 255;
/** Cada acabado es una paleta que tiñe cualquier color: terrenos, muros y objetos cambian a la vez. */
const TONES: Record<StyleId, (c: RGB) => RGB> = {
  clasico: (c) => c,
  pergamino: (c) => mix(mix(rgb('#3d2a18'), rgb('#f3e7c9'), Math.min(1, 0.12 + 1.25 * lum(c) ** 0.72)), c, 0.16),
  cripta: (c) => mix(mix(rgb('#0a0f1a'), rgb('#a5bdd6'), Math.min(1, lum(c) * 1.02)), c, 0.34),
  infernal: (c) => mix(mix(rgb('#150504'), rgb('#ffb98a'), Math.min(1, lum(c) * 0.95)), c, 0.36),
};
export function painter(style: StyleId): Paint {
  const memo = new Map<string, string>();
  return (hex, a = 1) => { const k = hex + a; let v = memo.get(k); if (!v) memo.set(k, (v = `rgba(${TONES[style](rgb(hex)).map(Math.round).join(',')},${a})`)); return v; };
}

const BASE: Record<string, string> = { s: '#8b8579', w: '#8d6239', t: '#b9b2a2', k: '#7d2b31', c: '#6f6252', a: '#2f6d8c', l: '#c8431a', g: '#5b7f3b', d: '#8a6a45', r: '#7c776c', n: '#d3b981', i: '#e3ebee', m: '#48583a' };
const N = 4; // la textura cubre 4×4 casillas y se repite
const tiles = new Map<string, HTMLCanvasElement>();
/** Textura continua de un terreno a `u` píxeles por casilla. */
function tile(t: string, style: StyleId, u: number): HTMLCanvasElement {
  const key = `${t}${style}${u}`; const hit = tiles.get(key); if (hit) return hit;
  const cv = document.createElement('canvas'), S = N * u; cv.width = cv.height = S;
  const g = cv.getContext('2d', { willReadFrequently: true })!, c = painter(style), r = rng(t.charCodeAt(0) * 97); g.scale(u, u); g.fillStyle = c(BASE[t]); g.fillRect(0, 0, N, N); g.lineCap = 'round';
  /** Dibuja también al otro lado del borde para que no se note la unión. */
  const wrap = (x: number, y: number, fn: () => void) => { for (const i of [-N, 0, N]) for (const j of [-N, 0, N]) { if (x + i < -1.2 || y + j < -1.2 || x + i > N + 1.2 || y + j > N + 1.2) continue; g.save(); g.translate(x + i, y + j); fn(); g.restore(); } };
  const spots = (n: number, col: string, a: number, lo: number, hi: number) => { for (let i = 0; i < n; i++) { const q = lo + r() * (hi - lo), w = r() * 3, s = 0.6 + r() * 0.4; wrap(r() * N, r() * N, () => { g.rotate(w); g.beginPath(); g.ellipse(0, 0, q, q * s, 0, 0, 7); g.fillStyle = c(col, a); g.fill(); }); } };
  const shade = () => (r() < 0.5 ? c('#000000', r() * 0.13) : c('#ffffff', r() * 0.1));
  switch (t) {
    case 's': for (let y = 0; y < N * 2; y++) for (let x = 0; x < N; x++) { const o = y % 2 ? 0.5 : 0, col = shade(); wrap(x + o, y / 2, () => { g.fillStyle = col; g.fillRect(0.02, 0.02, 0.96, 0.46); g.strokeStyle = c('#2b2620', 0.42); g.lineWidth = 0.03; g.strokeRect(0, 0, 1, 0.5); }); } spots(26, '#2b2620', 0.14, 0.02, 0.06); break;
    case 'w': for (let y = 0; y < N * 3; y++) { const o = r() * 2; for (let x = 0; x < 2; x++) { const col = shade(); wrap((x * 2 + o) % N, y / 3, () => { g.fillStyle = col; g.fillRect(0, 0, 2, 1 / 3); g.strokeStyle = c('#2e1a0c', 0.55); g.lineWidth = 0.022; g.strokeRect(0, 0, 2, 1 / 3); g.fillStyle = c('#2e1a0c', 0.6); for (const p of [0.07, 1.93]) g.fillRect(p - 0.015, 0.15, 0.03, 0.03); g.strokeStyle = c('#2e1a0c', 0.16); g.beginPath(); g.moveTo(0.2, 0.12); g.quadraticCurveTo(1, 0.04, 1.8, 0.14); g.moveTo(0.2, 0.22); g.quadraticCurveTo(1, 0.3, 1.8, 0.23); g.stroke(); }); } } break;
    case 't': for (let y = 0; y < N * 2; y++) for (let x = 0; x < N * 2; x++) { g.fillStyle = (x + y) % 2 ? c('#4d5560', 0.62) : shade(); g.fillRect(x / 2, y / 2, 0.5, 0.5); g.strokeStyle = c('#2b2620', 0.28); g.lineWidth = 0.018; g.strokeRect(x / 2, y / 2, 0.5, 0.5); } break;
    case 'k': for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { g.save(); g.translate(x + 0.5, y + 0.5); g.beginPath(); g.moveTo(0, -0.36); g.lineTo(0.36, 0); g.lineTo(0, 0.36); g.lineTo(-0.36, 0); g.closePath(); g.lineWidth = 0.045; g.strokeStyle = c('#d9a93a', 0.55); g.stroke(); g.beginPath(); g.arc(0, 0, 0.09, 0, 7); g.fillStyle = c('#d9a93a', 0.55); g.fill(); g.restore(); } for (let i = 0; i < N * 12; i++) { g.fillStyle = c('#000000', 0.07); g.fillRect(0, i / 12, N, 0.03); } break;
    case 'c': spots(60, '#000000', 0.07, 0.15, 0.5); spots(40, '#d8c7a6', 0.07, 0.1, 0.35); for (let i = 0; i < 16; i++) { const a = r() * 6, b = r(), e = r(); wrap(r() * N, r() * N, () => { g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.lineTo(0.2, 0.08 * b); g.lineTo(0.36, -0.1 * e); g.lineTo(0.55, 0.02); g.lineWidth = 0.022; g.strokeStyle = c('#1d1510', 0.4); g.stroke(); }); } spots(50, '#1d1510', 0.3, 0.015, 0.05); break;
    case 'a': spots(24, '#123e58', 0.2, 0.3, 0.8); spots(14, '#7fc0dc', 0.12, 0.2, 0.5); for (let i = 0; i < 30; i++) { const w = 0.14 + r() * 0.22; wrap(r() * N, r() * N, () => { g.beginPath(); g.moveTo(-w, 0); g.quadraticCurveTo(-w / 2, -0.09, 0, 0); g.quadraticCurveTo(w / 2, 0.09, w, 0); g.lineWidth = 0.026; g.strokeStyle = c('#c5e6f2', 0.42); g.stroke(); }); } break;
    case 'l': spots(40, '#ffb03a', 0.3, 0.12, 0.4); spots(26, '#ffe27a', 0.45, 0.04, 0.14); for (let i = 0; i < 26; i++) { const q = 0.14 + r() * 0.26, v = Array.from({ length: 7 }, () => 0.7 + r() * 0.4); wrap(r() * N, r() * N, () => { g.beginPath(); v.forEach((k, j) => g.lineTo(Math.cos((j / 7) * 6.283) * q * k, Math.sin((j / 7) * 6.283) * q * k)); g.closePath(); g.fillStyle = c('#3a130b', 0.85); g.fill(); }); } break;
    case 'g': spots(40, '#2f4f22', 0.14, 0.2, 0.7); spots(30, '#a5bd5c', 0.1, 0.2, 0.6); for (let i = 0; i < 120; i++) { const d = r() < 0.6, h = 0.08 + r() * 0.08; wrap(r() * N, r() * N, () => { g.beginPath(); for (const x of [-0.05, 0, 0.05]) { g.moveTo(x * 0.5, 0); g.lineTo(x, -h); } g.lineWidth = 0.022; g.strokeStyle = d ? c('#2f4f22', 0.6) : c('#a5bd5c', 0.55); g.stroke(); }); } spots(9, '#f0e2a0', 0.7, 0.02, 0.035); break;
    case 'd': spots(50, '#4f3820', 0.12, 0.12, 0.5); spots(30, '#c9a878', 0.13, 0.08, 0.35); spots(80, '#3b2917', 0.4, 0.012, 0.04); spots(18, '#b9b1a2', 0.55, 0.025, 0.06); break;
    case 'r': g.fillStyle = c('#3e3a33'); g.fillRect(0, 0, N, N); for (let y = 0; y < N * 3; y++) for (let x = 0; x < N * 3; x++) { const j = (r() - 0.5) * 0.06, col = shade(), q = 0.13 + r() * 0.025; wrap((x + (y % 2 ? 0.75 : 0.25)) / 3 + j, (y + 0.5) / 3 + j, () => { g.beginPath(); g.ellipse(0, 0, q * 1.08, q, 0, 0, 7); g.fillStyle = c('#8d887c'); g.fill(); g.fillStyle = col; g.fill(); }); } break;
    case 'n': spots(30, '#a98a52', 0.14, 0.2, 0.7); for (let i = 0; i < 26; i++) { const w = 0.3 + r() * 0.35; wrap(r() * N, r() * N, () => { g.beginPath(); g.moveTo(-w, 0); g.quadraticCurveTo(0, -0.13, w, 0); g.lineWidth = 0.03; g.strokeStyle = c('#a98a52', 0.38); g.stroke(); }); } spots(70, '#7d6437', 0.35, 0.01, 0.025); break;
    case 'i': spots(30, '#a9c3d1', 0.22, 0.2, 0.7); spots(40, '#ffffff', 0.5, 0.08, 0.3); spots(50, '#8fb0c2', 0.5, 0.012, 0.03); break;
    case 'm': spots(20, '#1e3a3a', 0.55, 0.2, 0.55); spots(30, '#7d8d4a', 0.22, 0.1, 0.4); for (let i = 0; i < 60; i++) wrap(r() * N, r() * N, () => { g.beginPath(); for (const x of [-0.06, 0, 0.06]) { g.moveTo(x, 0); g.lineTo(x * 1.4, -0.17); } g.lineWidth = 0.022; g.strokeStyle = c('#a3a65c', 0.5); g.stroke(); }); break;
  }
  if (tiles.size > 60) tiles.clear();
  tiles.set(key, cv); return cv;
}
function hatch(style: StyleId, u: number) {
  const key = `#${style}${u}`; const hit = tiles.get(key); if (hit) return hit;
  const cv = document.createElement('canvas'); cv.width = cv.height = N * u; const g = cv.getContext('2d', { willReadFrequently: true })!, r = rng(5); g.scale(u, u); g.lineWidth = 0.028; g.strokeStyle = style === 'pergamino' ? painter(style)('#241a10', 0.8) : painter(style)('#a99c86', 0.3);
  for (let y = 0; y < N * 2; y++) for (let x = 0; x < N * 2; x++) { g.save(); g.translate(x / 2 + 0.25, y / 2 + 0.25); g.rotate((Math.floor(r() * 4) * Math.PI) / 4); g.beginPath(); for (const o of [-0.13, 0, 0.13]) { g.moveTo(-0.21, o); g.lineTo(0.21, o); } g.stroke(); g.restore(); }
  tiles.set(key, cv); return cv;
}

/** Trazo de los muros; los de cueva tiemblan un poco, siempre igual para el mismo sitio. */
function wallPath(g: G, l: Wall[]) {
  const n = (x: number, y: number) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5; return (v - Math.floor(v) - 0.5) * 0.2; };
  const p = (x: number, y: number, rough: boolean): [number, number] => (rough ? [x + n(x, y), y + n(y + 9, x)] : [x, y]);
  g.beginPath();
  for (const w of l) {
    g.moveTo(...p(w.x1, w.y1, w.rough));
    if (w.rough) for (const k of [0.33, 0.66]) g.lineTo(...p(w.x1 + (w.x2 - w.x1) * k, w.y1 + (w.y2 - w.y1) * k, true));
    g.lineTo(...p(w.x2, w.y2, w.rough));
  }
}
export function drawObject(g: G, o: MapObject, c: Paint) {
  const d = OBJECTS[o.t]; if (!d) return;
  g.save(); g.translate(o.x, o.y); g.rotate((o.r * Math.PI) / 180); g.scale(o.s, o.s); g.lineJoin = g.lineCap = 'round';
  if (o.gm) g.globalAlpha = 0.55; else if (d.w > 0.6 && o.t !== 'alfombra' && o.t !== 'telarana' && o.t !== 'circulo') { g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 5; g.shadowOffsetX = 2; g.shadowOffsetY = 3; }
  if (g.shadowBlur) { g.beginPath(); g.ellipse(0, 0, d.w * 0.3, d.h * 0.3, 0, 0, 7); g.fillStyle = 'rgba(0,0,0,.4)'; g.fill(); g.shadowColor = 'transparent'; }
  d.draw(g, c); g.restore();
}

/** Píxeles por casilla: nitidez suficiente sin agotar la memoria de un móvil. */
export const unit = (d: Design, max = matchMedia('(pointer:coarse)').matches ? 5e6 : 12e6) => Math.max(8, Math.round(Math.min(d.cell * 1.15, 84, Math.sqrt(max / (d.cols * d.rows)))));

/** Pinta el mapa entero. `over`: va encima de una imagen, así que el vacío queda transparente. `dm`: enseña lo secreto. */
export function drawDesign(cv: HTMLCanvasElement, d: Design, o: { over: boolean; dm: boolean; u?: number }) {
  const u = o.u ?? unit(d), W = d.cols * u, H = d.rows * u; if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const g = cv.getContext('2d', { willReadFrequently: true })!, c = painter(d.style); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H);
  const fill = (t: HTMLCanvasElement) => g.createPattern(t, 'repeat')!, all = walls(d), vis = o.over && !d.show ? [] : all, solid = vis.filter((w) => w.kind === 'wall' || w.kind === 'secret' || w.kind === 'window');
  g.lineJoin = g.lineCap = 'round';
  /** Los patrones van en píxeles; los trazos, en casillas. */
  const units = (fn: () => void) => { g.save(); g.scale(u, u); fn(); g.restore(); };
  if (!o.over) {
    g.fillStyle = c(d.style === 'pergamino' ? '#d9ccb0' : '#1f1a16'); g.fillRect(0, 0, W, H);
    units(() => wallPath(g, solid)); g.lineWidth = u * 1.15; g.strokeStyle = fill(hatch(d.style, u)); g.stroke();
  }
  // Terrenos de menor a mayor: los naturales se derraman sobre los anteriores y deshacen la cuadrícula.
  const spill = (a: string, b: string) => { const q = TERRAINS.find((x) => x.id === b)?.cls; return b !== '' && b !== VOID && b !== UNKNOWN && q !== 'in' && ORDER.indexOf(b) < ORDER.indexOf(a); };
  for (const t of ORDER) {
    if (!d.cells.includes(t)) continue; const soft = 'lamcdngi'.includes(t), r = rng(t.charCodeAt(0));
    g.beginPath();
    for (let y = 0; y < d.rows; y++) for (let x = 0; x < d.cols; x++) {
      if (d.cells[y * d.cols + x] !== t) continue;
      g.rect(x * u - 0.3, y * u - 0.3, u + 0.6, u + 0.6);
      if (soft) for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) if (spill(t, cellAt(d, x + i, y + j))) for (let k = 0; k < 4; k++) {
        const q = (0.15 + r() * 0.2) * u, along = (k + 0.5 + (r() - 0.5) * 0.5) / 4, px = (i ? x + (i > 0 ? 1 : 0) : x + along) * u, py = (j ? y + (j > 0 ? 1 : 0) : y + along) * u; g.moveTo(px + q, py); g.arc(px, py, q, 0, 7);
      }
    }
    g.fillStyle = fill(tile(t, d.style, u)); g.fill();
    if (t === 'a' || t === 'm' || t === 'l') { g.save(); g.clip(); g.lineWidth = u * 0.16; g.strokeStyle = t === 'l' ? c('#ffd070', 0.5) : c('#0d2836', 0.32); g.beginPath(); for (let y = 0; y < d.rows; y++) for (let x = 0; x < d.cols; x++) if (d.cells[y * d.cols + x] === t) for (const [i, j, a, b, e, f] of [[-1, 0, 0, 0, 0, 1], [1, 0, 1, 0, 1, 1], [0, -1, 0, 0, 1, 0], [0, 1, 0, 1, 1, 1]]) { const n = cellAt(d, x + i, y + j); if (n && n !== t && ORDER.indexOf(n) >= ORDER.indexOf(t)) { g.moveTo((x + a) * u, (y + b) * u); g.lineTo((x + e) * u, (y + f) * u); } } g.stroke(); g.restore(); }
  }
  // Sombra que el muro echa sobre el suelo
  if (solid.length) {
    g.save(); g.beginPath(); for (let y = 0; y < d.rows; y++) for (let x = 0; x < d.cols; x++) { const t = d.cells[y * d.cols + x]; if (t !== VOID && t !== UNKNOWN) g.rect(x * u, y * u, u, u); } g.clip();
    units(() => { g.translate(0.06, 0.09); wallPath(g, solid); }); for (const [w, a] of [[0.75, 0.1], [0.5, 0.14], [0.32, 0.2]]) { g.lineWidth = u * w; g.strokeStyle = `rgba(0,0,0,${a})`; g.stroke(); }
    g.restore();
  }
  units(() => {
    const flat = (x: MapObject) => (x.t === 'alfombra' || x.t === 'circulo' ? 0 : 1), list = [...d.objects].sort((a, b) => flat(a) - flat(b)).filter((x) => o.dm || !x.gm);
    for (const x of list) if (!flat(x) || OBJECTS[x.t]?.group !== 'Exterior') drawObject(g, x, c);
    const ink = d.style === 'pergamino'; g.lineCap = 'round';
    wallPath(g, solid); g.lineWidth = 0.27; g.strokeStyle = c('#120d09'); g.stroke(); if (!ink) { g.lineWidth = 0.16; g.strokeStyle = c('#575048'); g.stroke(); g.lineWidth = 0.05; g.strokeStyle = c('#7d756a', 0.7); g.stroke(); }
    for (const w of vis) opening(g, w, c);
    for (const x of list) if (flat(x) && OBJECTS[x.t]?.group === 'Exterior') drawObject(g, x, c); // las copas tapan los muros
    if (o.dm) { if (!vis.length) guides(g, all); for (const w of all) if (w.kind === 'secret') secret(g, w); for (const x of list) if (x.gm) ring(g, x); }
  });
  // El texto va en píxeles: con letras de menos de un píxel el navegador las amontona.
  const ink = d.style === 'pergamino'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  for (const l of d.labels) if (o.dm || !l.gm) { g.font = `700 ${l.s * u}px Alegreya, Georgia, serif`; g.lineWidth = l.s * u * 0.22; g.strokeStyle = l.gm ? '#2b1d47' : ink ? c('#efe2c4') : 'rgba(10,8,6,.8)'; g.fillStyle = l.gm ? '#d3bff5' : ink ? '#2b1c10' : '#f6ecd4'; g.strokeText(l.text, l.x * u, l.y * u); g.fillText(l.text, l.x * u, l.y * u); }
}
const ORDER = 'lamdncgirtswk';
function opening(g: G, w: Wall, c: Paint) {
  if (w.kind !== 'door' && w.kind !== 'open' && w.kind !== 'window') return;
  g.save(); g.translate(w.x1, w.y1); g.rotate(Math.atan2(w.y2 - w.y1, w.x2 - w.x1)); g.lineWidth = 0.03; g.strokeStyle = c('#120d09');
  const r = (x: number, y: number, a: number, b: number, f: string) => { g.beginPath(); g.rect(x, y, a, b); g.fillStyle = c(f); g.fill(); g.stroke(); };
  if (w.kind === 'window') { r(0.18, -0.07, 0.64, 0.14, '#9ccfe4'); g.beginPath(); g.moveTo(0.5, -0.07); g.lineTo(0.5, 0.07); g.stroke(); }
  else { for (const x of [-0.04, 0.9]) r(x, -0.14, 0.14, 0.28, '#6a6761'); if (w.kind === 'open') { g.translate(0.1, 0); g.rotate(1.3); r(0, -0.05, 0.8, 0.11, '#a8743f'); } else { r(0.1, -0.09, 0.8, 0.18, '#a8743f'); g.beginPath(); g.arc(0.76, 0, 0.045, 0, 7); g.fillStyle = c('#e6c35a'); g.fill(); } }
  g.restore();
}
/** Solo para el DM: muros invisibles calcados sobre una imagen. */
function guides(g: G, l: Wall[]) { g.setLineDash([]); for (const [k, col] of [['wall', '#6fd3ff'], ['window', '#c9f2ff'], ['door', '#ffb84a'], ['open', '#7fe39c'], ['secret', '#c79bff']] as const) { wallPath(g, l.filter((w) => w.kind === k)); g.lineWidth = 0.13; g.strokeStyle = 'rgba(0,0,0,.6)'; g.stroke(); g.lineWidth = 0.07; g.strokeStyle = col; g.stroke(); } }
function secret(g: G, w: Wall) { const x = (w.x1 + w.x2) / 2, y = (w.y1 + w.y2) / 2; g.beginPath(); g.arc(x, y, 0.19, 0, 7); g.fillStyle = '#5b3f91'; g.fill(); g.fillStyle = '#fff'; g.font = '700 .28px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('S', x, y + 0.02); }
function ring(g: G, o: MapObject) { const d = OBJECTS[o.t]; g.beginPath(); g.arc(o.x, o.y, (Math.max(d.w, d.h) / 2) * o.s, 0, 7); g.setLineDash([0.14, 0.1]); g.lineWidth = 0.05; g.strokeStyle = '#c79bff'; g.stroke(); g.setLineDash([]); }

/** Miniatura de un objeto para la paleta. */
export function thumb(cv: HTMLCanvasElement, t: string, style: StyleId) { const d = OBJECTS[t], g = cv.getContext('2d')!, k = (cv.width * 0.88) / Math.max(d.w, d.h); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.setTransform(k, 0, 0, k, cv.width / 2, cv.height / 2); d.draw(g, painter(style)); }
export function swatch(cv: HTMLCanvasElement, t: string, style: StyleId) { const g = cv.getContext('2d')!, u = 40, p = tile(t, style, u); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(p, 0, 0, cv.width, cv.height, 0, 0, cv.width, cv.height); }
