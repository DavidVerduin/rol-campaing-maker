const GAP = 14, FOOT = 42;
/** Reparto en columnas que deja a `n` retratos (3:4, con su nombre debajo) lo más grandes posible sin salirse. */
export function fit(n: number, w: number, h: number) {
  let best = { cols: 1, size: 0 };
  for (let cols = 1; cols <= n; cols++) { const rows = Math.ceil(n / cols), size = Math.min(360, (w - GAP * (cols - 1)) / cols, ((h - GAP * (rows - 1)) / rows - FOOT) * .75); if (size > best.size) best = { cols, size }; }
  return best;
}
