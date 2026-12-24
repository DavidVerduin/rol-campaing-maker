export interface Die { d: number; v: number; drop?: boolean; neg?: boolean; }
export interface Roll { id: number; name: string; label: string; expr: string; mode: '' | 'adv' | 'dis'; dice: Die[]; mod: number; total: number; nat?: 'max' | 'min'; luck?: boolean; savage?: boolean; secret: boolean; dm: boolean; by: string; at: string; }
/** Cada persona tiene su color de dados; el DM, latón. */
export function diceColor(r: Pick<Roll, 'by' | 'dm'>) { if (r.dm) return { hue: 38, sat: 62 }; let h = 7; for (const c of r.by) h = (h * 31 + c.charCodeAt(0)) >>> 0; return { hue: [205, 265, 350, 150, 320, 185, 15, 235][h % 8], sat: 48 }; }
