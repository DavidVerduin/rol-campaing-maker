import { Ability } from '../sheet/model';

export interface Die { d: number; v: number; drop?: boolean; neg?: boolean; }
export interface Harm { dice: Die[]; mod: number; total: number; savage?: boolean; }
/** Salvación del objetivo. `ok` null: no tiene hoja y decide el DM. El total solo llega a los jugadores si es un personaje; la CD, solo al DM. */
export interface Save { ab: Ability; ok: boolean | null; dice?: Die[]; luck?: boolean; mod?: number; total?: number; dc?: number; }
/** Un ataque contra un objetivo. `hit` null: no se sabe la CA y decide el DM. `area`: sin tirada de ataque, solo salvación. `more`: lo que añade. Desde `ac`, solo le llega al DM. */
export interface Hit { a: string; area?: boolean; save?: Save; more?: { dmg?: Harm; half?: boolean; state?: string }; who: string; dice: Die[]; mod: number; total: number; nat?: 'max' | 'min'; luck?: boolean; hit: boolean | null; crit?: boolean; dmg?: Harm; ac?: number | null; life?: boolean; took?: { hp: number; temp?: number; spent?: string; state?: string }; skip?: boolean; asked?: boolean; /** Combate fácil: la ficha del objetivo, si la ve. */ tid?: string; /** Aguanta con 1 de vida. */ up?: boolean; }
/** Daño añadido que recibe, según la salvación. Igual que en el servidor. */
export const added = (h: Hit) => { const n = h.more?.dmg?.total ?? 0, ok = h.save?.ok; return ok === null ? 0 : ok ? (h.more?.half ? Math.floor(n / 2) : 0) : n; };
export const lost = (h: Hit) => (h.hit === false ? 0 : (h.dmg?.total ?? 0) + added(h));
export const stateOf = (h: Hit) => (h.hit !== false && h.save?.ok !== true && h.save?.ok !== null && h.more?.state) || '';
/** Un ataque que el DM aún no ha aplicado ni descartado. */
export const owes = (h: Hit) => h.hit !== false && !h.took && !h.skip && ((!!h.life && (!!h.dmg || (!!h.more?.dmg && (h.save?.ok === null || added(h) > 0)))) || (!!h.more?.state && h.save?.ok !== true));
/** «−13 · Derribado» */
export const toll = (n: number, state = '') => [n ? `−${n}` : '', state].filter(Boolean).join(' · ') || 'sin efecto';
/** Los dados de un ataque, en el orden en que se tiran. El daño de un área es uno para todos. */
export const diceOf = (l: Hit[]) => l.flatMap((h, i) => [...h.dice, ...(h.dmg?.dice ?? []), ...(h.save?.dice ?? []), ...(h.area && i ? [] : h.more?.dmg?.dice ?? [])]);
const saves = (l: Hit[]) => (l.every((h) => h.save?.ok) ? 'Se salva' : l.some((h) => h.save?.ok === false) ? 'No se salva' : '¿…?');
/** Lo que se lee en grande: el total, el daño de un ataque o si ha fallado. */
export const verdict = (r: Roll) => (!r.hits ? `${r.total}` : r.hits.every((h) => h.hit === false) ? 'Falla' : r.total ? `${r.total}` : r.hits[0].area ? saves(r.hits) : r.hits.some((h) => h.hit) ? 'Acierta' : '¿…?');
export interface Roll { id: number; name: string; label: string; expr: string; mode: '' | 'adv' | 'dis'; hits?: Hit[]; dice: Die[]; mod: number; total: number; nat?: 'max' | 'min'; luck?: boolean; savage?: boolean; secret: boolean; /** El DM la ha deshecho: queda tachada. */ undone?: boolean; /** Combate fácil: se cuenta por pasos. */ steps?: boolean; /** La ficha que ataca, si la ve. */ from?: string; dm: boolean; by: string; at: string; }
/** Cada persona tiene su color de dados; el DM, latón. */
export function diceColor(r: Pick<Roll, 'by' | 'dm'>) { if (r.dm) return { hue: 38, sat: 62 }; let h = 7; for (const c of r.by) h = (h * 31 + c.charCodeAt(0)) >>> 0; return { hue: [205, 265, 350, 150, 320, 185, 15, 235][h % 8], sat: 48 }; }
