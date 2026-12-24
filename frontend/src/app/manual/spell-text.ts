import { abName, type Ability, type Spell } from '../sheet/model';
import type { SpellInfo } from './spells';

/** Primera línea de un conjuro: lo que se consulta en plena partida. La hoja lee de aquí qué tirar. */
export function spellHead(s: SpellInfo) {
  const [ab, end] = s.hit.split(' '), hit = s.hit === 'a' ? 'Ataque de conjuro' : s.hit === 'm' ? 'Ataque de conjuro cuerpo a cuerpo' : ab ? `Salvación de ${abName(ab as Ability)}${end === 'half' ? ' (mitad si la supera)' : ''}` : '';
  return [s.time, s.range, s.area, s.duration + (s.conc ? ' (concentración)' : ''), s.ritual && 'Ritual', hit, s.damage && `Tirada: ${s.damage}${s.up ? ` (${s.level ? `${s.up.replace(' cada dos niveles', '')} por cada ${s.up.includes('cada dos') ? 'dos niveles' : 'nivel'} superior` : s.up})` : ''}`].filter(Boolean).join(' · ');
}
export const toSheetSpell = (s: SpellInfo): Spell => ({ level: s.level, name: s.name, notes: `${spellHead(s)}\n${s.text}`, prepared: false });
/** Lo que se puede tirar de un conjuro anotado en la hoja, sea del manual o escrito a mano. */
export function spellRolls(notes: string, castMod: number) {
  const m = /Tirada: ([^·(\n]+)/.exec(notes)?.[1].trim() ?? /\b\d*d\d+(\s*[+-]\s*(\d*d\d+|\d+))*/i.exec(notes)?.[0] ?? '';
  return { attack: /ataque de conjuro/i.test(notes), dice: m.replace(/\s*\+ tu modificador/, castMod ? `${castMod < 0 ? '-' : '+'}${Math.abs(castMod)}` : '') };
}
