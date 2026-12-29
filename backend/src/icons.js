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
