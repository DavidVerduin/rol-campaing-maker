import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * Iconos que trae la aplicación (dibujos y autoría en icons/LICENCIA.md). Viajan como un medio más, con el identificador «ico:nombre»:
 * así quien pinta una imagen no distingue unos de otros. Se guardan aparte de image_id, que solo admite medios subidos.
 */
export const ICON_DIR = fileURLToPath(new URL('./icons', import.meta.url));
export const ICONS = new Set(fs.readdirSync(ICON_DIR).filter((f) => f.endsWith('.svg')).map((f) => f.slice(0, -4)));
export const iconOf = (id) => (typeof id === 'string' && id.startsWith('ico:') && ICONS.has(id.slice(4)) ? id.slice(4) : null);

/** Lo que se enseña: su imagen, su icono o, si es PNJ o enemigo, el genérico. El jugador sin imagen lleva su inicial. */
export const imageRef = (asset, icon, kind) => asset ?? (icon ? `ico:${icon}` : kind === 'pc' ? null : 'ico:generico');

/** Cada icono tiene su lámina grande (icons/detalle, dibujadas por scripts/laminas.mjs), con el identificador «det:nombre». */
export const plateOf = (id) => (typeof id === 'string' && id.startsWith('det:') && ICONS.has(id.slice(4)) ? id.slice(4) : null);
const CLASSES = ['barbaro', 'bardo', 'brujo', 'clerigo', 'druida', 'explorador', 'guerrero', 'hechicero', 'mago', 'monje', 'paladin', 'picaro'];
const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), root = (s) => s.replace(/[ao]$/, '');
/** «Pícara 3 / Maga 1» → picaro. */
const classPlate = (name) => { const w = plain(name ?? '').split(/[^a-z]+/).map(root); return CLASSES.find((c) => w[0] === root(c)) ?? CLASSES.find((c) => w.includes(root(c))); };
/** Imagen de detalle: la elegida; si no, la de la ficha en grande; y si tampoco tiene, la lámina de su clase o la genérica. Nunca falta. */
export const detailRef = (o, sheet) => o.detail_id ?? (o.detail_icon ? `det:${o.detail_icon}` : o.image ?? `det:${o.icon ?? classPlate(sheet?.className) ?? 'generico'}`);
