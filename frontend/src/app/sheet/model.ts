export type Ability = 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha';
/** Lo que un ataque añade al acertar: un daño y un estado que pueden depender de una salvación. Sin bono de ataque, de ella depende todo su daño y alcanza a varios. */
export interface Effect { save: Ability | ''; dc: number; damage: string; half: boolean; state: string; }
/** `times`: cuántas veces entra en el ataque múltiple de una criatura. */
export interface Attack { name: string; bonus: string; damage: string; notes: string; times?: number; fx?: Effect; }
export interface Spell { level: number; name: string; notes: string; prepared: boolean; }
export interface Resource { label: string; value: number; max: number; rest?: 'short'; }
export interface Sheet {
  className: string; level: number; race: string; background: string; alignment: string; xp: number; cr: string; abilities: Record<Ability, number>; saves: Ability[]; skills: Record<string, number>; profBonus: number | null;
  ac: number; speed: string; darkvision?: number; initBonus: number; hp: { value: number; max: number; temp: number }; hitDice: { value: number; max: number; die: number }; death: { ok: number; ko: number }; inspiration: boolean;
  traits?: string[]; resources: Resource[]; /** Ataques por acción; las hojas antiguas no lo traen. */ multi?: number; attacks: Attack[]; castAbility: Ability | ''; slots: { max: number; used: number }[]; spells: Spell[]; equipment: string; money: Record<string, number>; features: string; proficiencies: string; story: string; notes: string;
}
export interface Character { id: string; campaignId: string; kind: 'pc' | 'npc' | 'enemy'; name: string; portraitId: string | null; /** Imagen de detalle; siempre hay una. */ detailId: string; /** Elegida a mano, no deducida de su ficha. */ detailSet: boolean; ownerId: string | null; ownerName: string | null; canEdit: boolean; summary: { className: string; race: string; level: number; cr: string; hp: { value: number; max: number } }; sheet: Sheet | null; }
export interface RollAsk { label: string; expr: string; d20: boolean; why: string[]; damage?: string; /** Posición del ataque en la hoja, si puede ir contra un objetivo. */ nth?: number; }

export const ABILITIES: { id: Ability; name: string; short: string; use: string }[] = [
  { id: 'str', name: 'Fuerza', short: 'FUE', use: 'Levantar, empujar, romper y golpear cuerpo a cuerpo.' }, { id: 'dex', name: 'Destreza', short: 'DES', use: 'Agilidad, reflejos, puntería y equilibrio.' }, { id: 'con', name: 'Constitución', short: 'CON', use: 'Aguante, salud y mantener la concentración.' },
  { id: 'int', name: 'Inteligencia', short: 'INT', use: 'Memoria, lógica y conocimientos.' }, { id: 'wis', name: 'Sabiduría', short: 'SAB', use: 'Percepción, intuición y fuerza de voluntad.' }, { id: 'cha', name: 'Carisma', short: 'CAR', use: 'Convencer, engañar, imponerse y encantar.' },
];
export const SKILLS: { id: string; name: string; ab: Ability; use: string }[] = [
  { id: 'acrobatics', name: 'Acrobacias', ab: 'dex', use: 'Mantener el equilibrio, hacer piruetas o zafarte de un agarre.' }, { id: 'arcana', name: 'Arcanos', ab: 'int', use: 'Saber de conjuros, objetos mágicos, símbolos y planos.' }, { id: 'athletics', name: 'Atletismo', ab: 'str', use: 'Trepar, saltar, nadar, agarrar o empujar.' },
  { id: 'deception', name: 'Engaño', ab: 'cha', use: 'Mentir, disimular o hacerte pasar por otro.' }, { id: 'history', name: 'Historia', ab: 'int', use: 'Recordar hechos, reinos, guerras y personajes.' }, { id: 'performance', name: 'Interpretación', ab: 'cha', use: 'Entretener con música, baile o actuación.' },
  { id: 'intimidation', name: 'Intimidación', ab: 'cha', use: 'Lograr algo con amenazas o presencia.' }, { id: 'investigation', name: 'Investigación', ab: 'int', use: 'Buscar pistas y sacar conclusiones.' }, { id: 'sleight', name: 'Juego de manos', ab: 'dex', use: 'Robar, ocultar o manipular algo sin que lo noten.' },
  { id: 'medicine', name: 'Medicina', ab: 'wis', use: 'Estabilizar a un moribundo o diagnosticar un mal.' }, { id: 'nature', name: 'Naturaleza', ab: 'int', use: 'Saber de terrenos, plantas, animales y clima.' }, { id: 'perception', name: 'Percepción', ab: 'wis', use: 'Ver, oír o notar que algo está ahí.' },
  { id: 'insight', name: 'Perspicacia', ab: 'wis', use: 'Saber si alguien miente o qué pretende.' }, { id: 'persuasion', name: 'Persuasión', ab: 'cha', use: 'Convencer con buenas maneras.' }, { id: 'religion', name: 'Religión', ab: 'int', use: 'Saber de dioses, ritos, cultos y símbolos sagrados.' },
  { id: 'stealth', name: 'Sigilo', ab: 'dex', use: 'Esconderte y moverte sin que te detecten.' }, { id: 'survival', name: 'Supervivencia', ab: 'wis', use: 'Rastrear, cazar, orientarte y prever el tiempo.' }, { id: 'animal', name: 'Trato con animales', ab: 'wis', use: 'Calmar, entender o controlar a un animal.' },
];
/** Rasgos de raza que el servidor aplica en las tiradas y al perder vida. */
export const TRAITS = [{ id: 'lucky', name: 'Suerte', use: 'Un 1 en el d20 se repite solo.' }, { id: 'savage', name: 'Ataques salvajes', use: 'Un dado de arma más en los críticos cuerpo a cuerpo.' }, { id: 'relentless', name: 'Aguante incansable', use: 'Al caer a 0 te quedas con 1, si tienes un recurso «Aguante» sin gastar.' }];
export const abName = (a: Ability) => ABILITIES.find((x) => x.id === a)!.name;
export const mod = (score: number) => Math.floor((score - 10) / 2);
export const sg = (n: number) => (n < 0 ? `−${-n}` : `+${n}`);
const ex = (n: number) => (n < 0 ? `${n}` : `+${n}`);
export const autoProf = (s: Sheet) => 2 + Math.floor((Math.max(1, s.level) - 1) / 4);
export const prof = (s: Sheet) => s.profBonus ?? autoProf(s);

export function abilityRoll(s: Sheet, a: Ability): RollAsk { const m = mod(s.abilities[a]); return { label: abName(a), d20: true, expr: `1d20${ex(m)}`, why: [`${abName(a)} ${s.abilities[a]} → ${sg(m)}`] }; }
export const saveBonus = (s: Sheet, a: Ability) => mod(s.abilities[a]) + (s.saves.includes(a) ? prof(s) : 0);
export function saveRoll(s: Sheet, a: Ability): RollAsk { return { label: `Salvación de ${abName(a)}`, d20: true, expr: `1d20${ex(saveBonus(s, a))}`, why: [`${abName(a)} ${sg(mod(s.abilities[a]))}`, ...(s.saves.includes(a) ? [`Competencia ${sg(prof(s))}`] : ['Sin competencia'])] }; }
export const skillBonus = (s: Sheet, id: string) => mod(s.abilities[SKILLS.find((k) => k.id === id)!.ab]) + Math.floor(prof(s) * (s.skills[id] ?? 0));
export function skillRoll(s: Sheet, id: string): RollAsk {
  const k = SKILLS.find((x) => x.id === id)!, r = s.skills[id] ?? 0;
  return { label: k.name, d20: true, expr: `1d20${ex(skillBonus(s, id))}`, why: [`${abName(k.ab)} ${sg(mod(s.abilities[k.ab]))}`, r === 2 ? `Pericia ${sg(prof(s) * 2)} (doble competencia)` : r === 1 ? `Competencia ${sg(prof(s))}` : r ? `Media competencia ${sg(Math.floor(prof(s) / 2))}` : 'Sin competencia'] };
}
export const initiative = (s: Sheet) => mod(s.abilities.dex) + s.initBonus;
export function initRoll(s: Sheet): RollAsk { return { label: 'Iniciativa', d20: true, expr: `1d20${ex(initiative(s))}`, why: [`Destreza ${sg(mod(s.abilities.dex))}`, ...(s.initBonus ? [`Otros ${sg(s.initBonus)}`] : [])] }; }
/** Dados de un daño: «1d8+3 perforante + 1d6 fuego» son los dos; «1d8+3 (1d10+3 a dos manos)», solo el primero. Igual que `damageOf` en el servidor. */
export const diceIn = (t: string) => {
  const all = (x: string) => [...x.matchAll(/([+\-−]\s*)?\d*d\d+(?:\s*[+\-−]\s*(?:\d*d\d+|\d+))*/gi)], bare = all((t ?? '').replace(/\([^)]*\)/g, ' '));
  return (bare.length ? bare : all(t ?? '')).filter((m, i) => !i || m[1]).map((m) => m[0]).join('').replace(/\s/g, '').replace(/−/g, '-').replace(/^\+/, '');
};
export const bonusOf = (a: Attack) => { const b = parseInt(a.bonus.replace(/\s/g, '').replace('−', '-'), 10); return Number.isNaN(b) ? null : b; };
/** Los ataques de una acción al usar el `i`: el ataque múltiple de la criatura («un mordisco y dos garras») o el mismo repetido. */
export function actionOf(s: Sheet, i: number): number[] {
  if (s.attacks[i] && bonusOf(s.attacks[i]) === null) return [i];
  const n = s.multi ?? 1, mix = s.attacks.flatMap((a, j) => (bonusOf(a) === null ? [] : Array<number>(a.times ?? 0).fill(j)));
  return n < 2 || (mix.length && !mix.includes(i)) ? [i] : mix.length ? mix.slice(0, 10) : Array<number>(n).fill(i);
}
/** «Salvación de Constitución CD 11: +2d8 veneno, mitad si se salva». */
export function effectText({ fx }: Attack) {
  if (!fx) return ''; const what = [fx.damage && `+${fx.damage}`, fx.state].filter(Boolean).join(' y ');
  return [fx.save && `Salvación de ${abName(fx.save)} CD ${fx.dc}`, [what, fx.save && fx.half && 'mitad si se salva'].filter(Boolean).join(', ')].filter(Boolean).join(': ');
}
export function attackRoll(a: Attack, i?: number): RollAsk { const b = bonusOf(a); return { label: a.name, d20: true, nth: b === null && !a.fx?.save ? undefined : i, expr: b === null ? '' : `1d20${ex(b)}`, why: [effectText(a), a.notes].filter(Boolean), damage: diceIn(a.damage) }; }
export const spellDC = (s: Sheet) => (s.castAbility ? 8 + prof(s) + mod(s.abilities[s.castAbility]) : null);
export const spellAttack = (s: Sheet) => (s.castAbility ? prof(s) + mod(s.abilities[s.castAbility]) : null);
export const subtitle = (c: Character) => { const s = c.summary; return c.kind === 'pc' ? [[s.className, s.level].filter(Boolean).join(' '), s.race].filter(Boolean).join(' · ') : [s.race || s.className, s.cr && `Desafío ${s.cr}`].filter(Boolean).join(' · '); };
