import { Theme } from './themes';

/**
 * Fondos con patrón. Se dibujan con un solo color de la paleta (`felt-3`, uno de los tres fondos sobre los que ya se comprueba el contraste):
 * por eso cualquier fondo vale con cualquier paleta. `d` son trazos; `f`, formas rellenas.
 */
export interface Backdrop { id: string; name: string; w: number; h: number; d?: string; f?: string; }
const spark = (x: number, y: number, r: number) => `M${x} ${y - r}L${x + r / 4} ${y - r / 4}L${x + r} ${y}L${x + r / 4} ${y + r / 4}L${x} ${y + r}L${x - r / 4} ${y + r / 4}L${x - r} ${y}L${x - r / 4} ${y - r / 4}z`;
const dot = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
/** Cara de un d20 con centro en (x, y), girada `t` grados. */
function d20(x: number, y: number, r: number, t: number) {
  const p = (a: number, k: number) => `${(x + Math.sin(((a + t) * Math.PI) / 180) * r * k).toFixed(1)} ${(y - Math.cos(((a + t) * Math.PI) / 180) * r * k).toFixed(1)}`, o = [0, 60, 120, 180, 240, 300].map((a) => p(a, 1)), i = [0, 120, 240].map((a) => p(a, 0.56));
  return `M${o.join('L')}zM${i.join('L')}zM${i[0]}L${o[0]}M${i[0]}L${o[1]}M${i[0]}L${o[5]}M${i[1]}L${o[1]}M${i[1]}L${o[2]}M${i[1]}L${o[3]}M${i[2]}L${o[3]}M${i[2]}L${o[4]}M${i[2]}L${o[5]}`;
}
export const BACKDROPS: Backdrop[] = [
  { id: 'liso', name: 'Liso', w: 1, h: 1 },
  { id: 'piedra', name: 'Sillares', w: 112, h: 72, d: 'M0 1h112M0 37h112M1 0v36M57 36v36', f: 'M61 41h47v27H61zM5 5h22v28H5z' },
  { id: 'panal', name: 'Panal', w: 56, h: 97, d: 'M28 65L0 48.500V16.200L28 0l28 16.200v32.300L28 65zM28 65v32' },
  { id: 'escamas', name: 'Escamas', w: 48, h: 48, d: 'M-24 0a24 24 0 0 0 48 0a24 24 0 0 0 48 0M0 24a24 24 0 0 0 48 0' },
  { id: 'rombos', name: 'Rombos', w: 64, h: 104, d: 'M32 0L64 52L32 104L0 52z', f: 'M32 30L45.500 52L32 74L18.500 52z' },
  { id: 'trenza', name: 'Trenzado', w: 72, h: 72, d: 'M0 9h36M0 18h36M0 27h36M36 45h36M36 54h36M36 63h36M45 0v36M54 0v36M63 0v36M9 36v36M18 36v36M27 36v36' },
  { id: 'olas', name: 'Olas', w: 120, h: 48, d: 'M0 12c20-16 40-16 60 0s40 16 60 0M0 36c20-16 40-16 60 0s40 16 60 0' },
  { id: 'madera', name: 'Tablones', w: 240, h: 128, d: 'M0 1h240M0 65h240M70 0v64M190 64v64M0 22c30 6 50-4 70 0M0 44c25-5 45 5 70 0M70 18c50-8 90 10 170 4M70 34c60 8 60-6 90-2s40 8 80 2M70 50c70-4 110 6 170-6M0 86c60-6 120 8 190 0M0 108c70 8 110-8 190 0M190 82c20 4 30 4 50 4M190 104c20-4 35 4 50 4', f: 'M128 26c8-3 16-1 16 1s-10 4-16 2-6-2 0-3z' },
  { id: 'estrellas', name: 'Estrellas', w: 200, h: 200, d: 'M36 44L88 26L128 66L170 52M128 66L116 118', f: spark(36, 44, 9) + spark(128, 66, 12) + spark(170, 52, 7) + spark(60, 150, 10) + spark(160, 164, 8) + dot(88, 26, 3) + dot(116, 118, 3) + dot(18, 100, 2) + dot(100, 176, 2.5) + dot(186, 110, 2) + dot(70, 90, 2) + dot(24, 184, 2) + dot(150, 10, 2) },
  { id: 'runas', name: 'Runas', w: 200, h: 180, d: 'M26 20v40M26 24l16 10M26 36l16 10M92 18v42M92 20l14 9l-14 10l16 20M158 20l12 12l-12 12l-12-12zM158 44l12 16M158 44l-12 16M30 104v40M30 104l-12 14M30 104l12 14M88 106v38M112 106v38M88 106l24 18M112 106l-24 18M164 102v42M164 122l14-16M164 122l-14-16' },
  { id: 'dados', name: 'Dados', w: 220, h: 200, d: d20(54, 52, 32, 12) + d20(164, 148, 28, -20) + 'M146 30l30 8l-8 30l-30-8zM40 128l34 10l-26 25zM40 128l17 21M94 96l14 20l-14 20l-14-20zM80 116h28', f: dot(157, 49, 3) + dot(149, 39, 2.6) + dot(165, 59, 2.6) },
];
const mix = (a: string, b: string, k: number) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
const find = (id?: string) => BACKDROPS.find((b) => b.id === id) ?? BACKDROPS[0];
/** Imagen de fondo en CSS, repetible y transparente entre los trazos. */
export function tile(id: string | undefined, ink: string) {
  const b = find(id); if (!b.d && !b.f) return 'none';
  return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${b.w}" height="${b.h}"><path d="${b.d ?? ''}" fill="none" stroke="${ink}" stroke-width="2" stroke-linejoin="round"/><path d="${b.f ?? ''}" fill="${ink}"/></svg>`)}")`;
}
/** Alrededor del mapa el fondo es casi negro con cualquier paleta: ahí el patrón va más apagado. */
export const around = (id: string | undefined, t: Theme) => tile(id, mix('#0c1112', t.vars['line'], t.light ? 0.22 : 0.5));
