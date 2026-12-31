export interface Die { d: number; v: number; drop?: boolean; neg?: boolean; }
/** Un ataque contra un objetivo. `hit` null: no se sabe la CA y decide el DM. Desde `ac`, solo le llega al DM. */
export interface Hit { a: string; who: string; dice: Die[]; mod: number; total: number; nat?: 'max' | 'min'; luck?: boolean; hit: boolean | null; crit?: boolean; dmg?: { dice: Die[]; mod: number; total: number; savage?: boolean }; ac?: number | null; life?: boolean; took?: { hp: number; temp?: number; spent?: string }; skip?: boolean; asked?: boolean; /** Combate fácil: la ficha del objetivo, si la ve. */ tid?: string; /** Aguanta con 1 de vida. */ up?: boolean; }
/** Daño que el DM aún no ha restado ni descartado. */
export const owes = (h: Hit) => !!h.life && !!h.dmg && h.hit !== false && !h.took && !h.skip;
/** Lo que se lee en grande: el total, el daño de un ataque o si ha fallado. */
export const verdict = (r: Roll) => (!r.hits ? `${r.total}` : r.hits.every((h) => h.hit === false) ? 'Falla' : r.total ? `${r.total}` : r.hits.some((h) => h.hit) ? 'Acierta' : '¿…?');
export interface Roll { id: number; name: string; label: string; expr: string; mode: '' | 'adv' | 'dis'; hits?: Hit[]; dice: Die[]; mod: number; total: number; nat?: 'max' | 'min'; luck?: boolean; savage?: boolean; secret: boolean; /** El DM la ha deshecho: queda tachada. */ undone?: boolean; /** Combate fácil: se cuenta por pasos. */ steps?: boolean; /** La ficha que ataca, si la ve. */ from?: string; dm: boolean; by: string; at: string; }
/** Cada persona tiene su color de dados; el DM, latón. */
export function diceColor(r: Pick<Roll, 'by' | 'dm'>) { if (r.dm) return { hue: 38, sat: 62 }; let h = 7; for (const c of r.by) h = (h * 31 + c.charCodeAt(0)) >>> 0; return { hue: [205, 265, 350, 150, 320, 185, 15, 235][h % 8], sat: 48 }; }
