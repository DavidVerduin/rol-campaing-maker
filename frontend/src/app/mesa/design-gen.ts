import { blank, Design, MapObject, rng, StyleId, VOID } from './design';

export type GenKind = 'mazmorra' | 'cueva' | 'bosque' | 'taberna';
export const GENERATORS: { id: GenKind; name: string; hint: string; /** Empieza a oscuras y con visión por personaje. */ dark?: boolean }[] = [
  { id: 'mazmorra', name: 'Mazmorra', hint: 'Salas, pasillos y secretos', dark: true }, { id: 'cueva', name: 'Cueva', hint: 'Galerías, agua y cristales', dark: true }, { id: 'bosque', name: 'Bosque', hint: 'Camino, río y claros' }, { id: 'taberna', name: 'Taberna', hint: 'Salón, cocina y cuartos' },
];
type Rnd = () => number;
interface Room { x: number; y: number; w: number; h: number; }
const int = (r: Rnd, a: number, b: number) => a + Math.floor(r() * (b - a + 1));
const pick = <T>(r: Rnd, l: T[]) => l[Math.floor(r() * l.length)];
/** Lienzo de trabajo: celdas en una matriz que al final se une en texto. */
class Work {
  readonly c: string[]; readonly objects: MapObject[] = [];
  constructor(readonly d: Design) { this.c = [...d.cells]; }
  get(x: number, y: number) { return x < 0 || y < 0 || x >= this.d.cols || y >= this.d.rows ? '' : this.c[y * this.d.cols + x]; }
  set(x: number, y: number, t: string) { if (x >= 0 && y >= 0 && x < this.d.cols && y < this.d.rows) this.c[y * this.d.cols + x] = t; }
  rect(q: Room, t: string) { for (let y = q.y; y < q.y + q.h; y++) for (let x = q.x; x < q.x + q.w; x++) this.set(x, y, t); }
  put(t: string, x: number, y: number, r = 0, s = 1, gm = false) { this.objects.push({ t, x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100, r, s: Math.round(s * 100) / 100, ...(gm ? { gm } : {}) }); }
  done(): Design { return { ...this.d, cells: this.c.join(''), objects: this.objects.slice(0, 600) }; }
}
/** Bordea una sala de muro, dejando sin tocar lo que ya hubiera. */
function ring(d: Design, q: Room) { for (let x = q.x; x < q.x + q.w; x++) for (const y of [q.y, q.y + q.h]) d.edges[`h:${x}:${y}`] ??= 'wall'; for (let y = q.y; y < q.y + q.h; y++) for (const x of [q.x, q.x + q.w]) d.edges[`v:${x}:${y}`] ??= 'wall'; }

function dungeon(w: Work, r: Rnd) {
  const { d } = w, rooms: Room[] = [], want = Math.max(4, Math.round((d.cols * d.rows) / 62));
  for (let i = 0; i < 500 && rooms.length < want; i++) {
    const q = { w: int(r, 3, Math.min(8, d.cols - 3)), h: int(r, 3, Math.min(6, d.rows - 3)), x: 0, y: 0 }; q.x = int(r, 1, d.cols - q.w - 1); q.y = int(r, 1, d.rows - q.h - 1);
    if (rooms.every((o) => q.x > o.x + o.w + 1 || o.x > q.x + q.w + 1 || q.y > o.y + o.h + 1 || o.y > q.y + q.h + 1)) rooms.push(q);
  }
  rooms.sort((a, b) => a.x + a.y - b.x - b.y);
  const own = (x: number, y: number) => rooms.findIndex((q) => x >= q.x && y >= q.y && x < q.x + q.w && y < q.y + q.h), mid = (q: Room) => [q.x + Math.floor(q.w / 2), q.y + Math.floor(q.h / 2)];
  // Árbol mínimo entre salas, más algún atajo para que no sea un pasillo único
  const links: [number, number][] = [], inTree = new Set([0]), dist = (a: number, b: number) => { const [p, q] = [mid(rooms[a]), mid(rooms[b])]; return Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]); };
  while (inTree.size < rooms.length) { let best: [number, number] = [0, 0], m = Infinity; for (const a of inTree) for (let b = 0; b < rooms.length; b++) if (!inTree.has(b) && dist(a, b) < m) { m = dist(a, b); best = [a, b]; } inTree.add(best[1]); links.push(best); }
  for (let i = 0; i < Math.floor(rooms.length / 4); i++) { const a = int(r, 0, rooms.length - 1), b = int(r, 0, rooms.length - 1); if (a !== b && !links.some((l) => l.includes(a) && l.includes(b))) links.push([a, b]); }
  rooms.forEach((q) => { w.rect(q, 's'); ring(d, q); });
  links.forEach(([a, b], n) => {
    let [x, y] = mid(rooms[a]); const [tx, ty] = mid(rooms[b]); let horiz = r() < 0.5; const secret = n >= rooms.length - 1 && r() < 0.6;
    while (x !== tx || y !== ty) {
      if (horiz ? x === tx : y === ty) horiz = !horiz;
      const nx = horiz ? x + Math.sign(tx - x) : x, ny = horiz ? y : y + Math.sign(ty - y), k = horiz ? `v:${Math.max(x, nx)}:${y}` : `h:${x}:${Math.max(y, ny)}`;
      if (own(nx, ny) < 0 && w.get(nx, ny) === VOID) w.set(nx, ny, 's');
      if (own(x, y) !== own(nx, ny) && d.edges[k] === 'wall') d.edges[k] = secret ? 'secret' : r() < 0.72 ? 'door' : 'gap';
      x = nx; y = ny;
    }
  });
  const free = [...rooms.keys()].slice(1); const themes = ['trono', 'cripta', 'almacen', 'cuartel', 'biblioteca', 'laboratorio', 'fuente', 'ruina', 'trampa'];
  const [c0x, c0y] = mid(rooms[0]); w.put('escalera', c0x + 0.5, c0y + 0.5, 180, 0.8);
  rooms.forEach((q, i) => {
    d.labels.push({ text: String(i + 1), x: q.x + 0.5, y: q.y + 0.5, s: 0.55, gm: true });
    if (q.w >= 4) { w.put('antorcha', q.x + q.w - 0.7, q.y + 0.35, 180); if (q.w * q.h > 24) w.put('antorcha', q.x + 0.4, q.y + q.h - 0.35); }
  });
  let t = int(r, 0, themes.length - 1);
  for (const i of free) {
    const q = rooms[i], cx = q.x + q.w / 2, cy = q.y + q.h / 2, big = q.w >= 5 && q.h >= 4, th = themes[t++ % themes.length];
    if (th === 'trono' && big) { w.rect({ x: Math.floor(cx) - 1, y: q.y + 1, w: 2, h: q.h - 1 }, 'k'); w.put('trono', Math.floor(cx), q.y + 0.75); for (const x of [q.x + 1, q.x + q.w - 1]) w.put('columna', x, cy); }
    else if (th === 'cripta') { for (let x = q.x + 1; x < q.x + q.w - 0.5; x += 1.6) w.put('sarcofago', x, cy, 0, 0.75); w.put('huesos', q.x + q.w - 0.8, q.y + q.h - 0.7, 40); }
    else if (th === 'almacen') { for (let n = 0; n < 5; n++) w.put(pick(r, ['barril', 'caja', 'barril', 'caja', 'cofre']), q.x + 0.6 + (n % 3) * 0.85, q.y + q.h - 0.6 - Math.floor(n / 3) * 0.85, int(r, -9, 9)); }
    else if (th === 'cuartel') { for (let x = q.x + 1.2; x < q.x + q.w - 1; x += 1.4) w.put('cama', x, q.y + 1.15, 0, 0.8); w.put('armas', cx, q.y + q.h - 0.4, 0, 0.9); }
    else if (th === 'biblioteca') { for (let x = q.x + 1.2; x < q.x + q.w - 0.9; x += 2) w.put('estanteria', x, q.y + 0.35, 0, 0.95); w.put('mesa', cx, cy + 0.3); w.put('silla', cx, cy + 1, 180); w.put('vela', cx + 0.5, cy + 0.2); }
    else if (th === 'laboratorio') { w.put('circulo', cx, cy, 0, Math.min(q.w, q.h) / 4); w.put('caldero', cx, cy); w.put('estanteria', cx, q.y + 0.35, 0, 0.9); }
    else if (th === 'fuente' && big) { w.put('fuente', cx, cy); for (const [a, b] of [[0.8, 0.8], [q.w - 0.8, q.h - 0.8]]) w.put('estatua', q.x + a, q.y + b, 0, 0.8); }
    else if (th === 'trampa') { w.put('trampa', Math.floor(cx) + 0.5, Math.floor(cy) + 0.5, 0, 1, true); w.put('cofre', cx, q.y + 0.6); }
    else { w.put('telarana', q.x + 0.75, q.y + 0.75); w.put('huesos', cx, cy, int(r, 0, 359)); w.put('roca', q.x + q.w - 0.8, q.y + q.h - 0.8, int(r, 0, 359), 0.8); }
  }
  w.put('altar', rooms.at(-1)!.x + rooms.at(-1)!.w / 2, rooms.at(-1)!.y + rooms.at(-1)!.h - 0.7, 0, 0.85);
}
function cave(w: Work, r: Rnd) {
  const { cols: C, rows: R } = w.d; let m = Array.from({ length: C * R }, (_, i) => { const x = i % C, y = Math.floor(i / C); return x > 0 && y > 0 && x < C - 1 && y < R - 1 && r() < 0.58; });
  const at = (x: number, y: number) => x >= 0 && y >= 0 && x < C && y < R && m[y * C + x];
  for (let k = 0; k < 4; k++) m = m.map((_, i) => { const x = i % C, y = Math.floor(i / C); if (!x || !y || x === C - 1 || y === R - 1) return false; let n = 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if (at(x + a, y + b)) n++; return n >= 5; });
  // Se queda la galería mayor: sin rincones inalcanzables
  let best: number[] = []; const seen = new Set<number>();
  for (let i = 0; i < m.length; i++) if (m[i] && !seen.has(i)) { const g = [i]; seen.add(i); for (let k = 0; k < g.length; k++) { const x = g[k] % C, y = Math.floor(g[k] / C); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const j = (y + b) * C + x + a; if (at(x + a, y + b) && !seen.has(j)) { seen.add(j); g.push(j); } } } if (g.length > best.length) best = g; }
  if (best.length < 12) { w.rect({ x: 1, y: 1, w: C - 2, h: R - 2 }, 'c'); best = [...w.c.keys()].filter((i) => w.c[i] === 'c'); }
  for (const i of best) w.c[i] = 'c';
  const pools = Math.max(1, Math.round(best.length / 130)), wet = new Set<number>();
  for (let k = 0; k < pools; k++) { const o = pick(r, best), ox = o % C, oy = Math.floor(o / C), s = 1.6 + r() * 1.9; for (const i of best) { const x = i % C, y = Math.floor(i / C); if (Math.hypot(x - ox, (y - oy) * 1.2) < s + r() * 0.7) { w.c[i] = 'a'; wet.add(i); } } }
  const dry = best.filter((i) => !wet.has(i)), edge = dry.filter((i) => { const x = i % C, y = Math.floor(i / C); return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => w.get(x + a, y + b) === VOID); }), used = new Set<number>();
  const scatter = (l: number[], t: string, n: number, lo = 0.7, hi = 1.1) => { for (let k = 0, q = 0; k < n && q < n * 8 && l.length; q++) { const i = pick(r, l); if (used.has(i)) continue; used.add(i); k++; w.put(t, (i % C) + 0.5, Math.floor(i / C) + 0.5, int(r, 0, 359), lo + r() * (hi - lo)); } };
  const n = dry.length / 100; scatter(edge, 'cristal', Math.ceil(n * 2.5)); scatter(edge, 'roca', Math.ceil(n * 4), 0.6, 1); scatter(edge, 'seta', Math.ceil(n * 3)); scatter(dry, 'huesos', Math.ceil(n), 0.7, 0.9); scatter(dry, 'hoguera', 1, 0.9, 1);
}
function forest(w: Work, r: Rnd) {
  const { cols: C, rows: R } = w.d, ph = r() * 6, noise = (x: number, y: number) => Math.sin(x * 0.42 + ph) + Math.sin(y * 0.5 + ph * 1.7) + Math.sin((x + y) * 0.27 + ph * 0.6);
  w.rect({ x: 0, y: 0, w: C, h: R }, 'g');
  const wave = (base: number, amp: number, f: number, p: number) => (t: number) => base + Math.sin(t * f + p) * amp + Math.sin(t * f * 2.3 + p * 2) * amp * 0.35;
  const river = r() < 0.75 ? wave(C * (0.25 + r() * 0.5), C * 0.09, 0.3, r() * 6) : null, road = wave(R * (0.35 + r() * 0.3), R * 0.14, 0.24, r() * 6);
  if (river) for (let y = 0; y < R; y++) { const x = Math.round(river(y)); for (let k = -1; k < 1; k++) w.set(x + k, y, 'a'); w.set(x + 1, y, r() < 0.4 ? 'a' : 'n'); if (r() < 0.5) w.set(x - 2, y, 'n'); }
  let prev = Math.round(road(0)); for (let x = 0; x < C; x++) { const y = Math.round(road(x)); for (let k = Math.min(y, prev); k <= Math.max(y, prev) + 1; k++) w.set(x, k, w.get(x, k) === 'a' ? 'r' : 'd'); prev = y; } // donde cruza el río hay un vado de piedra
  const fx = int(r, 3, C - 4), fy = road(fx) < R / 2 ? int(r, Math.floor(R * 0.7), R - 4) : int(r, 3, Math.max(3, Math.floor(R * 0.3)));
  if (w.get(fx, fy) === 'g') { w.put('hoguera', fx + 0.5, fy + 0.5); w.put('tienda', fx + 2.3, fy - 0.2, 90, 0.9); w.put('tronco', fx + 0.4, fy + 2, int(r, -12, 12), 0.8); }
  for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) {
    if (w.get(x, y) !== 'g' || Math.hypot(x - fx, y - fy) < 3.6 || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => 'dr'.includes(w.get(x + a, y + b) || 'z'))) continue;
    const n = noise(x, y), v = r(), px = x + 0.3 + r() * 0.4, py = y + 0.3 + r() * 0.4;
    if (v < 0.1 + Math.max(0, n) * 0.16) w.put(n > 1.2 || r() < 0.25 ? 'pino' : 'arbol', px, py, int(r, 0, 359), 0.75 + r() * 0.55); else if (v > 0.965) w.put('arbusto', px, py, int(r, 0, 359), 0.8 + r() * 0.3); else if (v > 0.945) w.put('roca', px, py, int(r, 0, 359), 0.6 + r() * 0.5); else if (v > 0.935) w.put('seta', px, py, 0, 0.7);
  }
}
function tavern(w: Work, r: Rnd) {
  const { d } = w, { cols: C, rows: R } = d; w.rect({ x: 0, y: 0, w: C, h: R }, 'g');
  const W = Math.min(C - 4, 17), H = Math.min(R - 5, 12), X = Math.floor((C - W) / 2), Y = Math.max(1, Math.floor((R - H) / 2) - 1), flip = r() < 0.5, E = d.edges;
  const split = Math.max(6, Math.round(W * 0.66)), kit = Math.max(3, Math.round(H * 0.42)), side = flip ? X : X + split, sw = W - split, hall = { x: flip ? X + sw : X, y: Y, w: split, h: H }, wx = flip ? X + sw : side;
  w.rect({ x: X, y: Y, w: W, h: H }, 'w'); w.rect({ x: side, y: Y, w: sw, h: kit }, 't');
  for (let y = Y; y < Y + H; y++) E[`v:${wx}:${y}`] = 'wall'; for (let x = side; x < side + sw; x++) E[`h:${x}:${Y + kit}`] = 'wall';
  E[`v:${wx}:${Y + 1}`] = 'door'; E[`v:${wx}:${Y + H - 2}`] = 'door';
  const dx = hall.x + Math.floor(hall.w / 2), road = Y + H; E[`h:${dx}:${road}`] = 'door'; E[`h:${dx - 1}:${road}`] = 'door'; for (const x of [hall.x + 1, hall.x + hall.w - 2]) for (const y of [Y, road]) E[`h:${x}:${y}`] = 'window';
  for (let y = road; y < R; y++) { w.set(dx, y, 'r'); w.set(dx - 1, y, 'r'); } for (let x = 0; x < C; x++) for (const y of [R - 2, R - 1]) w.set(x, y, 'd');
  w.put('chimenea', hall.x + hall.w / 2, Y + 0.45); w.put('alfombra', hall.x + hall.w / 2, Y + 2, 0, 0.9);
  const bx = flip ? hall.x + 1.4 : hall.x + hall.w - 1.4; w.put('barra', bx, Y + 3.6, 90); for (const y of [2.5, 3.5, 4.5]) w.put('silla', bx + (flip ? 0.8 : -0.8), Y + y, flip ? 90 : 270, 0.8);
  for (let y = Y + 4.2; y < Y + H - 1.2; y += 3) for (let x = hall.x + (flip ? 3.6 : 1.9); x < hall.x + hall.w - (flip ? 1.4 : 3); x += 3.1) { w.put('mesaredonda', x, y); const n = int(r, 2, 4); for (let k = 0; k < n; k++) { const a = (k / n) * 360 + 45; w.put('silla', x + Math.cos((a * Math.PI) / 180) * 0.95, y + Math.sin((a * Math.PI) / 180) * 0.95, a + 90, 0.85); } w.put('vela', x, y - 0.1); }
  w.put('caldero', side + sw / 2, Y + 0.7); w.put('mesa', side + sw / 2, Y + kit / 2 + 0.4, 0, 0.8); for (let k = 0; k < 3; k++) w.put(k % 2 ? 'caja' : 'barril', flip ? side + 0.6 : side + sw - 0.6, Y + kit - 0.6 - k * 0.8);
  w.put('cama', flip ? side + 0.8 : side + sw - 0.8, Y + kit + 1.2, 0, 0.9); w.put('cofre', side + sw / 2, Y + kit + 0.5, 0, 0.8); w.put('caracol', flip ? side + 0.95 : side + sw - 0.95, Y + H - 1, 0, 0.95);
  w.put('carro', Math.min(C - 2, X + W - 1), R - 1.1, 8, 0.9); w.put('antorcha', dx + 1.35, road + 0.4); w.put('antorcha', dx - 1.35, road + 0.4);
  for (let y = 0; y < R - 2; y++) for (let x = 0; x < C; x++) if (w.get(x, y) === 'g' && (x < X - 1 || x > X + W || y < Y - 1 || y > road + 0) && Math.abs(x - dx) > 2 && r() < 0.13) w.put(pick(r, ['arbol', 'arbusto', 'arbusto', 'pino']), x + 0.5, y + 0.5, int(r, 0, 359), 0.7 + r() * 0.3);
}
/** Mapa nuevo del tipo pedido, con el tamaño y el acabado del actual. */
export function generate(kind: GenKind, seed: number, o: { cols: number; rows: number; cell: number; style?: StyleId }): Design {
  const d = { ...blank(Math.max(16, o.cols), Math.max(12, o.rows), o.cell), style: o.style ?? 'clasico' }, w = new Work(d), r = rng(seed);
  ({ mazmorra: dungeon, cueva: cave, bosque: forest, taberna: tavern })[kind](w, r);
  return w.done();
}
