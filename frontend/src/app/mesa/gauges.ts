import type { Bar, Token } from './model';

/** Contador circular listo para pintar, en unidades del mapa y centrado en la ficha. */
export interface Gauge { label: string; text: string; color: string; /** Solo lo ve el DM. */ secret: boolean; x: number; y: number; r: number; w: number; d: string; num: { y: number; size: number; w: number; text: string } | null; }
export interface Gauges { /** Radio hasta donde llega la ficha con su anillo. */ out: number; ring: Gauge | null; dots: Gauge[]; }

const LIFE = /^(vida|salud|p\.?\s?[gv]\.?|hp)\b/i;
const SPOTS = [-50, -10, 30, -130, -170].map((a) => (a * Math.PI) / 180); // a la derecha primero; deja libres el número, el nombre y los estados
export const lifeOf = (bars: Bar[]) => bars.find((b) => LIFE.test(b.label));
export const part = (b: Bar) => (b.max > 0 ? Math.min(1, Math.max(0, b.value / b.max)) : 0);
/** Arco desde arriba y en el sentido del reloj. */
export function arc(r: number, f: number): string {
  if (f <= 0) return '';
  if (f > 0.999) return `M0 ${-r}A${r} ${r} 0 1 1 0 ${r}A${r} ${r} 0 1 1 0 ${-r}`;
  const a = 2 * Math.PI * f; return `M0 ${-r}A${r} ${r} 0 ${f > 0.5 ? 1 : 0} 1 ${(r * Math.sin(a)).toFixed(2)} ${(-r * Math.cos(a)).toFixed(2)}`;
}
/**
 * La vida rodea la ficha; los demás contadores son círculos pequeños sobre su borde. `c` es el lado de la casilla y `k` el zoom:
 * por mucho que se aleje el mapa, el anillo y los círculos conservan un grosor mínimo en pantalla.
 */
export function gauges(t: Pick<Token, 'bars' | 'size'>, c: number, k: number): Gauges {
  const r = t.size * c * 0.46, i = t.bars.findIndex((b) => LIFE.test(b.label)), w = Math.max(Math.min(c * 0.11 * Math.max(1, Math.sqrt(t.size)), r * 0.4), 3.4 / k), R = r - c * 0.03 + w / 2;
  const make = (b: Bar, o: Pick<Gauge, 'x' | 'y' | 'r' | 'w' | 'num'>): Gauge => ({ ...o, label: b.label, text: `${b.value}/${b.max}`, color: b.color, secret: !b.visible, d: arc(o.r, part(b)) });
  const out = i < 0 ? r : R + w / 2, size = Math.max(c * 0.2, 12 / k), text = i < 0 ? '' : `${t.bars[i].value}/${t.bars[i].max}`, wide = text.length * size * 0.55 + size * 0.5;
  const ring = i < 0 ? null : make(t.bars[i], { x: 0, y: 0, r: R, w, num: wide <= out * 2 ? { y: -out - size * 0.62, size, w: wide, text } : null });
  const g = Math.max(c * 0.17, 4.6 / k), dots = t.bars.filter((_, j) => j !== i).map((b, j) => {
    const s = String(b.value), fs = Math.min(g * 1.05, (g * 2) / s.length); return make(b, { x: out * Math.cos(SPOTS[j % 5]), y: out * Math.sin(SPOTS[j % 5]), r: g, w: g * 0.42, num: fs * k >= 9 ? { y: fs * 0.34, size: fs, w: 0, text: s } : null });
  });
  return { out, ring, dots };
}
