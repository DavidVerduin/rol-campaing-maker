/** Cuentas de la iniciativa de todos: cada dado tiene su sector, con paredes que no se ven. */
export interface Grid { cols: number; rows: number; /** Lado libre para el dado, en píxeles. */ size: number; }
/** Reparte `n` sectores iguales en w×h de forma que el dado quepa lo más grande posible. `foot` es lo que ocupan el nombre y el total. */
export function sectors(n: number, w: number, h: number, foot: number): Grid {
  let best: Grid = { cols: 1, rows: n, size: 0 };
  for (let cols = 1; cols <= n; cols++) { const rows = Math.ceil(n / cols), size = Math.min(w / cols, h / rows - foot); if (size > best.size) best = { cols, rows, size }; }
  return best;
}
/** Centro del sector `i`, medido desde el centro de la pantalla y con la y hacia arriba. La última fila va centrada. */
export function center(i: number, n: number, g: Grid, w: number, h: number, foot: number) {
  const row = Math.floor(i / g.cols), inRow = Math.min(g.cols, n - row * g.cols);
  return { x: ((i % g.cols) - (inRow - 1) / 2) * (w / g.cols), y: ((g.rows - 1) / 2 - row) * (h / g.rows) + foot / 2 };
}
const fold = (p: number, a: number) => { if (a <= 0) return 0; const t = (((p + a) % (4 * a)) + 4 * a) % (4 * a); return t < 2 * a ? t - a : 3 * a - t; };
/** Por dónde va un dado que rebota en un sector de ±a por ±b y acaba en su centro. `e` va de 0 a 1; `dist` es lo que recorre. */
export const bounce = (e: number, a: number, b: number, angle: number, dist: number) => ({ x: fold(Math.cos(angle) * dist * (1 - e), a), y: fold(Math.sin(angle) * dist * (1 - e), b) });
