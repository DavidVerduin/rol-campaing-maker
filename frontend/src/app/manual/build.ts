import { ABILITIES, type Ability, abName, mod, type Resource, type Sheet, SKILLS } from '../sheet/model';
import { type ClassInfo, CLASSES } from './classes';
import { armorClass, ARMORS, FIST, weaponAttack, WEAPONS } from './gear';
import { DRAGONS, type Race, RACES } from './races';
import { toSheetSpell } from './spell-text';
import { type SpellInfo, SPELLS } from './spells';

export const ARRAY = [15, 14, 13, 12, 10, 8];
export interface Choice { race: Race; cls: ClassInfo; base: Record<Ability, number>; free: Ability[]; dragon: number; skills: string[]; past: string[]; cantrips: string[]; spells: string[]; background: string; }
const byName = (n: string) => { const s = SPELLS.find((x) => x.name === n); if (!s) throw new Error(`No existe el conjuro ${n}`); return s; };

/** Lo recomendado para empezar: conjuros fáciles de usar y que resuelven cosas distintas. */
const TIPS: Record<string, [string[], string[]]> = {
  bard: [['Burla cruel', 'Ilusión menor'], ['Curar heridas', 'Onda atronadora', 'Fuego feérico', 'Hechizar persona']], cleric: [['Llama sagrada', 'Orientación', 'Luz'], ['Saeta guiadora', 'Palabra de curación', 'Escudo de la fe', 'Santuario']],
  druid: [['Crear llama', 'Garrote mágico'], ['Curar heridas', 'Enmarañar', 'Buenas bayas', 'Fuego feérico']], sorcerer: [['Descarga de fuego', 'Rayo de escarcha', 'Luz', 'Mano de mago'], ['Manos ardientes', 'Escudo']],
  warlock: [['Descarga sobrenatural', 'Ilusión menor'], ['Reprensión infernal', 'Hechizar persona']], wizard: [['Descarga de fuego', 'Mano de mago', 'Luz'], ['Proyectil mágico', 'Escudo', 'Dormir', 'Armadura de mago', 'Detectar magia', 'Onda atronadora']],
};
/** El dominio de la vida los tiene siempre preparados. */
const DOMAIN = ['Bendición', 'Curar heridas'];

export const spreadFor = (c: ClassInfo) => Object.fromEntries(c.order.map((a, i) => [a, ARRAY[i]])) as Record<Ability, number>;
export const freeFor = (r: Race, c: ClassInfo): Ability[] => (r.free ? c.order.filter((a) => !r.bonus[a]).slice(0, r.free) : []);
export const total = (c: Pick<Choice, 'race' | 'base' | 'free'>, a: Ability) => c.base[a] + (c.race.bonus[a] ?? 0) + (c.free.includes(a) ? 1 : 0);
export const raceSkills = (r: Race) => (r.id === 'elf' ? ['perception'] : r.id === 'halforc' ? ['intimidation'] : []);
export const pastPicks = (r: Race) => (r.id === 'halfelf' ? 4 : 2);
export const spellPicks = (c: Choice) => (!c.cls.cast ? 0 : c.cls.spells ?? Math.max(1, mod(total(c, c.cls.cast)) + 1));
export const options = (c: ClassInfo, level: 0 | 1): SpellInfo[] => (c.letter ? SPELLS.filter((s) => s.level === level && s.classes.includes(c.letter!) && !(c.id === 'cleric' && DOMAIN.includes(s.name))).sort((a, b) => a.name.localeCompare(b.name, 'es')) : []);

/** Elección completa y jugable a partir solo de raza y clase. Cada paso del asistente la retoca. */
export function suggest(race: Race, cls: ClassInfo): Choice {
  const c: Choice = { race, cls, base: spreadFor(cls), free: freeFor(race, cls), dragon: 8, skills: [], past: [], cantrips: [], spells: [], background: '' };
  const fixed = raceSkills(race), best = (l: string[]) => [...l].sort((a, b) => score(c, b) - score(c, a));
  c.skills = best(cls.skills.filter((k) => !fixed.includes(k))).slice(0, cls.pick);
  c.past = best(SKILLS.map((k) => k.id).filter((k) => !fixed.includes(k) && !c.skills.includes(k))).slice(0, pastPicks(race));
  const [ca, sp] = TIPS[cls.id] ?? [[], []]; c.cantrips = ca.slice(0, cls.cantrips ?? 0); c.spells = sp.slice(0, spellPicks(c));
  return c;
}
/** Las más útiles en la mesa desempatan. */
const USEFUL = ['perception', 'stealth', 'athletics', 'persuasion', 'insight', 'investigation', 'survival', 'arcana'];
const score = (c: Choice, id: string) => total(c, SKILLS.find((k) => k.id === id)!.ab) * 10 + (USEFUL.includes(id) ? 8 - USEFUL.indexOf(id) : 0);

/** Hoja de nivel 1 completa. */
export function build(c: Choice): Partial<Sheet> {
  const { race, cls } = c, abilities = Object.fromEntries((Object.keys(c.base) as Ability[]).map((a) => [a, total(c, a)])) as Record<Ability, number>, m = (a: Ability) => mod(abilities[a]);
  const skills: Record<string, number> = {}; for (const k of [...raceSkills(race), ...c.skills, ...c.past]) skills[k] = 1;
  if (cls.id === 'rogue') for (const k of [...c.skills].sort((a, b) => score(c, b) - score(c, a)).slice(0, 2)) skills[k] = 2;
  const armor = ARMORS.find((a) => a.name === cls.kit.armor), s = { abilities, level: 1, profBonus: null } as Sheet, defense = cls.id === 'fighter';
  const ac = (armor ? armorClass(armor, s) + (defense ? 1 : 0) : 10 + m('dex') + (cls.id === 'barbarian' ? m('con') : cls.id === 'monk' ? m('wis') : cls.id === 'sorcerer' ? 3 : 0)) + (cls.kit.shield ? 2 : 0);
  const hp = Math.max(1, cls.die + m('con') + (race.id === 'dwarf' ? 1 : 0) + (cls.id === 'sorcerer' ? 1 : 0)), speed = `${String(race.speed).replace('.', ',')} m`, cast = cls.cast ?? (race.id === 'tiefling' ? 'cha' : race.id === 'elf' ? 'int' : '');
  const attacks = cls.kit.attacks.map((n) => weaponAttack(n === FIST.name ? FIST : WEAPONS.find((w) => w.name === n)!, s)), resources: Resource[] = [], features = race.traits.map((t) => `${t.name}. ${t.text}`);
  if (cls.uses) { const max = cls.uses.max === 'cha' ? Math.max(1, m('cha')) : cls.uses.max === 'lvl5' ? 5 : cls.uses.max; resources.push({ label: cls.uses.label, value: max, max, ...(cls.id === 'fighter' ? { rest: 'short' as const } : {}) }); }
  if (cls.id === 'rogue') attacks.push({ name: 'Ataque furtivo', bonus: '', damage: '1d6', notes: 'Una vez por turno, súmalo a tu daño si atacas con ventaja o hay un aliado junto al objetivo.' });
  if (cls.id === 'fighter') attacks.push({ name: 'Nuevas energías', bonus: '', damage: '1d10+1', notes: 'Acción adicional: recuperas esa vida. Gasta 1 de Nuevas energías' });
  if (race.id === 'dragonborn') { const d = DRAGONS[c.dragon]; attacks.push({ name: `Aliento de ${d.type}`, bonus: '', damage: `2d6 ${d.type}`, notes: `Acción, ${d.shape}. Salvación de ${d.save} CD ${10 + m('con')}, mitad si la superan. Gasta 1 de Aliento`, fx: { save: ABILITIES.find((a) => a.name === d.save)!.id, dc: 10 + m('con'), damage: '', half: true, state: '' } }); resources.push({ label: 'Aliento', value: 1, max: 1, rest: 'short' }); features.unshift(`Dragón ${d.name.toLowerCase()}. Resistencia al daño de ${d.type}.`); }
  if (race.id === 'halforc') resources.push({ label: 'Aguante', value: 1, max: 1 });
  const spells = [...c.cantrips, ...c.spells, ...(cls.id === 'cleric' ? DOMAIN : [])].map(byName).map(toSheetSpell), ready = cls.id === 'wizard' ? Math.max(1, m('int') + 1) : 99;
  let n = 0; for (const x of spells) if (x.level) x.prepared = n++ < ready;
  if (race.id === 'elf') spells.push({ ...toSheetSpell(byName(['Prestidigitación', 'Descarga de fuego'].find((x) => !c.cantrips.includes(x))!)) });
  if (race.id === 'tiefling' && !c.cantrips.includes('Taumaturgia')) spells.push(toSheetSpell(byName('Taumaturgia')));
  return {
    className: cls.name, race: race.name, level: 1, background: c.background, abilities, saves: cls.saves, skills, ac, speed, darkvision: race.dark, hp: { value: hp, max: hp, temp: 0 }, hitDice: { value: 1, max: 1, die: cls.die },
    traits: race.id === 'halfling' ? ['lucky'] : race.id === 'halforc' ? ['savage', 'relentless'] : [], resources, attacks, castAbility: cast, slots: Array.from({ length: 9 }, (_, i) => ({ max: i ? 0 : cls.slots ?? 0, used: 0 })), spells: spells.sort((a, b) => a.level - b.level),
    equipment: [armor?.name, cls.kit.shield && 'Escudo', ...cls.kit.attacks.filter((x) => x !== FIST.name), cls.kit.gear].filter(Boolean).join('\n'), money: { cp: 0, sp: 0, ep: 0, gp: 10, pp: 0 },
    features: [...features, ...cls.features.filter(([l]) => l === 1).map(([, t, d]) => `${t}. ${d}`), ...(defense ? ['Estilo elegido: Defensa. Ya está sumado a tu CA.'] : [])].join('\n\n'),
    proficiencies: [`Armadura: ${cls.armor}`, `Armas: ${cls.weapons}`, cls.tools && `Herramientas: ${cls.tools}`, `Idiomas: ${race.languages}`].filter(Boolean).join('\n'),
  };
}
export const why = (c: Choice, a: Ability) => [`${c.base[a]} de base`, ...(c.race.bonus[a] || c.free.includes(a) ? [`+${(c.race.bonus[a] ?? 0) + (c.free.includes(a) ? 1 : 0)} por raza`] : [])].join(', ');
export { abName, CLASSES, RACES };
