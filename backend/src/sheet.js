import { need, num, oneOf, text } from './lib/util.js';

export const ABILITIES = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
export const SKILLS = ['acrobatics', 'animal', 'arcana', 'athletics', 'deception', 'history', 'insight', 'intimidation', 'investigation', 'medicine', 'nature', 'perception', 'performance', 'persuasion', 'religion', 'sleight', 'stealth', 'survival'];

/** Rasgos que el servidor aplica solo: Suerte (mediano), Ataques salvajes y Aguante incansable (semiorco). */
export const TRAITS = ['lucky', 'savage', 'relentless'];
const ENDURE = 'Aguante';

export const emptySheet = () => ({
  className: '', level: 1, race: '', background: '', alignment: '', xp: 0, cr: '',
  abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, saves: [], skills: {}, profBonus: null,
  ac: 10, speed: '9 m', darkvision: 0, initBonus: 0, hp: { value: 10, max: 10, temp: 0 }, hitDice: { value: 1, max: 1, die: 8 }, death: { ok: 0, ko: 0 }, inspiration: false,
  traits: [], resources: [], multi: 1, attacks: [], castAbility: '', slots: Array.from({ length: 9 }, () => ({ max: 0, used: 0 })), spells: [],
  equipment: '', money: { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 }, features: '', proficiencies: '', story: '', notes: '',
});

const obj = (v, n) => { need(v && typeof v === 'object' && !Array.isArray(v), `${n}: no válido`); return v; };
const list = (v, n, max, fn) => { need(Array.isArray(v) && v.length <= max, `${n}: máximo ${max}`); return v.map((x) => fn(obj(x, n))); };
const int = (v, n, min, max, def) => num(v, n, { min, max, def, integer: true });
const short = (n, max = 80) => (v) => text(v, n, { max });
const long = (n) => (v) => text(v, n, { max: 20000 });

/** Lo que un ataque añade al acertar: un daño y un estado que pueden depender de una salvación. Si el ataque no tiene bono, de la salvación depende todo su daño. */
const effect = (v) => { obj(v, 'Efecto'); return { save: oneOf(v.save, 'Salvación', ['', ...ABILITIES], ''), dc: int(v.dc, 'CD', 1, 40, 10), damage: text(v.damage, 'Daño añadido', { max: 60, def: '' }), half: Boolean(v.half), state: text(v.state, 'Estado', { max: 30, def: '' }) }; };

const FIELDS = {
  className: short('Clase'), race: short('Raza'), background: short('Trasfondo'), alignment: short('Alineamiento'), speed: short('Velocidad', 60), darkvision: (v) => num(v, 'Visión en la oscuridad', { min: 0, max: 100 }), cr: short('Desafío', 10),
  level: (v) => int(v, 'Nivel', 0, 30), xp: (v) => int(v, 'Experiencia', 0, 9_999_999), ac: (v) => int(v, 'CA', 0, 60), initBonus: (v) => int(v, 'Iniciativa', -30, 30),
  profBonus: (v) => (v === null ? null : int(v, 'Competencia', 0, 15)), inspiration: Boolean,
  abilities: (v) => Object.fromEntries(ABILITIES.map((a) => [a, int(obj(v, 'Características')[a], 'Característica', 0, 40, 10)])),
  saves: (v) => { need(Array.isArray(v), 'Salvaciones no válidas'); return ABILITIES.filter((a) => v.includes(a)); },
  skills: (v) => Object.fromEntries(SKILLS.filter((s) => obj(v, 'Habilidades')[s]).map((s) => [s, oneOf(v[s], 'Habilidad', [0.5, 1, 2])])),
  hp: (v) => { const max = int(obj(v, 'Vida').max, 'Vida máxima', 0, 9999); return { max, value: Math.min(max, int(v.value, 'Vida', 0, 9999)), temp: int(v.temp, 'Vida temporal', 0, 999, 0) }; },
  hitDice: (v) => ({ value: int(obj(v, 'Dados de golpe').value, 'Dados de golpe', 0, 60), max: int(v.max, 'Dados de golpe', 0, 60), die: oneOf(v.die, 'Dado de golpe', [4, 6, 8, 10, 12, 20]) }),
  death: (v) => ({ ok: int(obj(v, 'Muerte').ok, 'Éxitos', 0, 3), ko: int(v.ko, 'Fallos', 0, 3) }),
  traits: (v) => { need(Array.isArray(v), 'Rasgos no válidos'); return TRAITS.filter((t) => v.includes(t)); },
  resources: (v) => list(v, 'Recursos', 4, (r) => { const max = int(r.max, 'Máximo', 0, 9999); return { label: text(r.label, 'Recurso', { min: 1, max: 20 }), max, value: Math.min(max, int(r.value, 'Valor', 0, 9999)), ...(r.rest === 'short' ? { rest: 'short' } : {}) }; }),
  multi: (v) => int(v, 'Ataques por acción', 1, 10),
  // `times`: cuántas veces entra en el ataque múltiple de una criatura («un mordisco y dos garras»).
  attacks: (v) => list(v, 'Ataques', 30, (a) => { const times = int(a.times, 'Veces', 0, 10, 0); return { name: text(a.name, 'Ataque', { max: 60 }), bonus: text(a.bonus, 'Bono', { max: 12, def: '' }), damage: text(a.damage, 'Daño', { max: 60, def: '' }), notes: text(a.notes, 'Notas', { max: 600, def: '' }), ...(times ? { times } : {}), ...(a.fx ? { fx: effect(a.fx) } : {}) }; }),
  castAbility: (v) => oneOf(v, 'Aptitud mágica', ['', ...ABILITIES]),
  slots: (v) => { need(Array.isArray(v) && v.length === 9, 'Espacios de conjuro no válidos'); return v.map((s) => { const max = int(obj(s, 'Espacios').max, 'Espacios', 0, 20); return { max, used: Math.min(max, int(s.used, 'Espacios usados', 0, 20)) }; }); },
  spells: (v) => list(v, 'Conjuros', 200, (s) => ({ level: int(s.level, 'Nivel', 0, 9), name: text(s.name, 'Conjuro', { max: 80 }), notes: text(s.notes, 'Notas', { max: 2000, def: '' }), prepared: Boolean(s.prepared) })),
  money: (v) => Object.fromEntries(['cp', 'sp', 'ep', 'gp', 'pp'].map((k) => [k, int(obj(v, 'Dinero')[k], 'Dinero', 0, 9_999_999, 0)])),
  equipment: long('Equipo'), features: long('Rasgos'), proficiencies: long('Competencias'), story: long('Historia'), notes: long('Notas'),
};

/** Aplica cambios parciales validados sobre una ficha. Las claves desconocidas se ignoran. */
export function parseSheet(input, base = emptySheet()) {
  obj(input, 'Ficha');
  const out = { ...base };
  for (const [k, fn] of Object.entries(FIELDS)) if (input[k] !== undefined) out[k] = fn(input[k]);
  return out;
}

/** Lo que suma una hoja a la salvación de una característica. */
export const saveBonus = (s, a) => Math.floor((s.abilities[a] - 10) / 2) + (s.saves.includes(a) ? s.profBonus ?? 2 + Math.floor((Math.max(1, s.level) - 1) / 4) : 0);

/** Aguante incansable: al caer a 0 se queda con 1 de vida si le queda el uso, que vuelve con un descanso largo. */
export function endure(before, after) {
  const i = (after.resources ?? []).findIndex((r) => r.label === ENDURE && r.value > 0);
  if (!after.traits?.includes('relentless') || after.hp.value > 0 || before.hp.value <= 0 || after.hp.max < 1 || i < 0) return null;
  return { ...after, hp: { ...after.hp, value: 1 }, resources: after.resources.map((r, j) => (j === i ? { ...r, value: r.value - 1 } : r)) };
}

const COLORS = ['#4c8fd0', '#d09a35', '#4fa56b', '#9874d6'];
/** Contadores que la ficha del tablero toma de la hoja: única fuente de verdad para vida y recursos. */
export const sheetBars = (s) => [
  { label: 'Vida', value: s.hp.value, max: s.hp.max, color: '#d9534a', visible: true },
  ...s.resources.map((r, i) => ({ label: r.label, value: r.value, max: r.max, color: COLORS[i], visible: true })),
];
export const applyBars = (s, bars) => parseSheet({
  hp: { ...s.hp, value: Math.min(s.hp.max, Math.max(0, bars[0]?.value ?? s.hp.value)) },
  resources: s.resources.map((r, i) => ({ ...r, value: Math.min(r.max, Math.max(0, bars[i + 1]?.value ?? r.value)) })),
}, s);
