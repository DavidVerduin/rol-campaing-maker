import { ABILITIES, emptySheet, parseSheet, SKILLS } from '../sheet.js';

// Nombres de campo de la hoja oficial 5e, de D&D Beyond y equivalentes en español. Se comparan sin espacios, acentos ni mayúsculas.
const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const AB = { str: ['str', 'strength', 'fue', 'fuerza'], dex: ['dex', 'dexterity', 'des', 'destreza'], con: ['con', 'constitution', 'constitucion'], int: ['int', 'intelligence', 'inteligencia'], wis: ['wis', 'wisdom', 'sab', 'sabiduria'], cha: ['cha', 'charisma', 'car', 'carisma'] };
const SK = {
  acrobatics: ['acrobatics', 'acrobacias'], animal: ['animal', 'animalhandling', 'tratoconanimales', 'manejodeanimales'], arcana: ['arcana', 'arcanos', 'conocimientoarcano'], athletics: ['athletics', 'atletismo'], deception: ['deception', 'engano'],
  history: ['history', 'historia'], insight: ['insight', 'perspicacia'], intimidation: ['intimidation', 'intimidacion'], investigation: ['investigation', 'investigacion'], medicine: ['medicine', 'medicina'], nature: ['nature', 'naturaleza'],
  perception: ['perception', 'percepcion'], performance: ['performance', 'interpretacion', 'actuacion'], persuasion: ['persuasion'], religion: ['religion'], sleight: ['sleightofhand', 'juegodemanos'], stealth: ['stealth', 'sigilo'], survival: ['survival', 'supervivencia'],
};
const SKILL_ABILITY = { acrobatics: 'dex', animal: 'wis', arcana: 'int', athletics: 'str', deception: 'cha', history: 'int', insight: 'wis', intimidation: 'cha', investigation: 'int', medicine: 'wis', nature: 'int', perception: 'wis', performance: 'cha', persuasion: 'cha', religion: 'int', sleight: 'dex', stealth: 'dex', survival: 'wis' };
// Casillas numeradas de la hoja oficial: salvaciones y habilidades en orden alfabético inglés.
const SAVE_BOX = { str: 11, dex: 18, con: 19, int: 20, wis: 21, cha: 22 };
const SPELL_LEVELS = [[1014, 1022, 0], [1023, 1033, 1], [1034, 1046, 2], [1047, 1059, 3], [1060, 1072, 4], [1073, 1081, 5], [1082, 1090, 6], [1091, 1099, 7], [10100, 10106, 8], [10107, 101013, 9]];
const spellLevel = (n) => (n === 1015 ? 1 : SPELL_LEVELS.find(([a, b]) => n >= a && n <= b)?.[2] ?? 1);

/** De campos {nombre: valor} a { name, sheet, found }. found = datos reconocidos. */
export function mapFields(raw) {
  const f = new Map();
  for (const [k, v] of Object.entries(raw)) { const n = norm(k); if (v !== '' && v != null && v !== false && !f.has(n)) f.set(n, v); }
  let found = 0;
  const str = (...names) => { for (const n of names) { const v = f.get(n); if (typeof v === 'string' && v.trim()) { found++; return v.trim(); } } return ''; };
  const parse = (v) => { const m = /[+\-−–]?\s*\d+/.exec(String(v ?? '').replace(/(\d)[.,](?=\d{3}\b)/g, '$1')); return m ? Number(m[0].replace(/\s/g, '').replace(/[−–]/, '-')) : null; };
  const int = (min, max, ...names) => { for (const n of names) { const v = parse(f.get(n)); if (v !== null) { found++; return Math.min(max, Math.max(min, v)); } } return null; };
  const checked = (...names) => names.some((n) => { const v = f.get(n); return v === true || (typeof v === 'string' && /^(p|e|x|•|yes|on|si)$/i.test(v.trim())); });
  const clip = (s, n) => s.slice(0, n);

  const base = emptySheet(), out = {};
  const name = clip(str('charactername', 'charactername2', 'nombredelpersonaje', 'nombrepersonaje', 'personaje'), 60);
  const cls = str('classlevel', 'clasenivel', 'claseynivel', 'class', 'clase');
  if (cls) {
    const nums = [...cls.matchAll(/\d+/g)].map((m) => Number(m[0]));
    if (nums.length) out.level = Math.min(30, nums.reduce((a, b) => a + b, 0));
    out.className = clip(nums.length === 1 ? cls.replace(/[\s,(]*(nivel|level|lvl)?\s*\d+\)?/i, '').trim() : cls, 80);
  }
  const lvl = int(1, 30, 'level', 'nivel'); if (lvl) out.level = lvl;
  for (const [k, ...n] of [['race', 'race', 'raza', 'species', 'especie'], ['background', 'background', 'trasfondo'], ['alignment', 'alignment', 'alineamiento']]) { const v = str(...n); if (v) out[k] = clip(v, 80); }
  const r = norm(out.race ?? ''); // lo que la raza hace sola en la mesa
  if (/mediano|halfling/.test(r)) out.traits = ['lucky'];
  if (/semiorco|halforc/.test(r)) out.traits = ['savage'];
  if (/enano|dwarf|elf|gnom|semiorco|halforc|tief|tifl/.test(r)) out.darkvision = 18;
  const xp = int(0, 9_999_999, 'xp', 'experiencepoints', 'puntosdeexperiencia'); if (xp !== null) out.xp = xp;

  out.abilities = { ...base.abilities };
  for (const a of ABILITIES) {
    const score = AB[a].map((n) => f.get(n)).find((v) => parse(v) !== null), mod = AB[a].map((n) => f.get(`${n}mod`)).find((v) => parse(v) !== null);
    let v = parse(score);
    // Mucha gente escribe el modificador en la casilla grande y la puntuación en la pequeña.
    if (parse(mod) !== null && (v === null || /^\s*[+\-−]/.test(String(score)) || (v < 6 && parse(mod) > 5))) v = parse(mod) > 5 ? parse(mod) : v ?? 10 + 2 * parse(mod);
    if (v !== null) { found++; out.abilities[a] = Math.min(40, Math.max(0, v)); }
  }
  const mod = (a) => Math.floor((out.abilities[a] - 10) / 2);
  const auto = 2 + Math.floor((Math.max(1, out.level ?? 1) - 1) / 4);
  const prof = int(0, 15, 'profbonus', 'proficiencybonus', 'bonodecompetencia', 'bonificadorporcompetencia'), p = prof ?? auto;
  if (prof !== null && prof !== auto) out.profBonus = prof;

  // Competencias: la casilla marcada o, si no hay ninguna, lo que se deduce del total escrito.
  const deduce = (total, m) => (total === null ? 0 : p && total - m === 2 * p ? 2 : p && total - m === p ? 1 : 0);
  const total = (names) => names.map((n) => parse(f.get(n))).find((x) => x !== null) ?? null;
  const box = (n) => checked(`checkbox${n}`);
  const anyBox = Object.values(SAVE_BOX).some(box) || SKILLS.some((_, i) => box(23 + i));
  out.saves = ABILITIES.filter((a) => checked(...AB[a].map((n) => `${n}prof`))
    || (anyBox ? box(SAVE_BOX[a]) : deduce(total(AB[a].flatMap((n) => [`st${n}`, `${n}save`, `salvacion${n}`])), mod(a)) > 0));
  out.skills = {};
  SKILLS.forEach((s, i) => {
    const d = deduce(total(SK[s]), mod(SKILL_ABILITY[s])), mark = String(f.get(`${SK[s][0]}prof`) ?? '').trim().toUpperCase();
    const r = mark === 'E' ? 2 : mark ? 1 : anyBox ? (box(23 + i) ? Math.max(1, d) : 0) : d;
    if (r) out.skills[s] = r;
  });
  found += out.saves.length + Object.keys(out.skills).length;

  const ac = int(0, 60, 'ac', 'ca', 'armorclass', 'clasedearmadura'); if (ac !== null) out.ac = ac;
  const ini = int(-30, 30, 'initiative', 'init', 'iniciativa'); if (ini !== null) out.initBonus = Math.max(-30, Math.min(30, ini - mod('dex')));
  const speed = str('speed', 'velocidad'); if (speed) out.speed = clip(/^\d+$/.test(speed) ? (Number(speed) >= 15 ? `${speed} pies` : `${speed} m`) : speed, 60);
  const max = int(0, 9999, 'hpmax', 'maxhp', 'puntosdegolpemaximos', 'pgmaximos', 'pgmax'), cur = int(0, 9999, 'hpcurrent', 'currenthp', 'puntosdegolpeactuales', 'pgactuales');
  if (max !== null || cur !== null) out.hp = { max: max ?? cur, value: Math.min(cur ?? max, max ?? cur), temp: int(0, 999, 'hptemp', 'temphp', 'puntosdegolpetemporales') ?? 0 };
  const hm = /(\d+)?\s*d\s*(4|6|8|10|12)\b/i.exec(str('hdtotal', 'hd', 'totalhd', 'dadosdegolpe')), hn = Math.min(60, Number(hm?.[1] ?? out.level ?? 1));
  if (hm) out.hitDice = { value: hn, max: hn, die: Number(hm[2]) };
  if (checked('inspiration')) out.inspiration = true;

  out.attacks = [];
  for (let i = 1; i <= 6; i++) {
    const an = str(...(i === 1 ? ['wpnname', 'wpnname1', 'arma1'] : [`wpnname${i}`, `arma${i}`]));
    if (an) out.attacks.push({ name: clip(an, 60), bonus: clip(str(`wpn${i}atkbonus`, `arma${i}bono`), 12), damage: clip(str(`wpn${i}damage`, `arma${i}dano`), 60), notes: '' });
  }
  const money = Object.fromEntries([['cp', 'pc'], ['sp', 'ppl'], ['ep', 'pe'], ['gp', 'po'], ['pp', 'ppt']].map(([k, es]) => [k, int(0, 9_999_999, k, es) ?? 0]));
  if (Object.values(money).some(Boolean)) out.money = money;

  const join = (parts) => clip(parts.filter(([, v]) => v).map(([t, v]) => (t ? `${t}: ${v}` : v)).join('\n\n'), 20000);
  const eq = [...f.keys()].filter((k) => /^eqname\d+$/.test(k)).map((k) => { const q = f.get(k.replace('name', 'qty')); return `${f.get(k)}${q && q !== '1' ? ` ×${q}` : ''}`; });
  out.equipment = join([['', str('equipment', 'equipment2', 'equipo')], ['', eq.join('\n')]]);
  out.features = join([['', str('featuresandtraits', 'featurestraits1', 'rasgosyatributos', 'rasgos')], ['', str('feattraits', 'featurestraits2', 'featuresandtraits2')], ['', str('featurestraits3')], ['', str('attacksspellcasting', 'actions1')]]);
  out.proficiencies = clip(str('proficiencieslang', 'proficiencieslanguages', 'competenciaseidiomas', 'otrascompetenciaseidiomas'), 20000);
  out.story = join([['Personalidad', str('personalitytraits', 'rasgosdepersonalidad')], ['Ideales', str('ideals', 'ideales')], ['Vínculos', str('bonds', 'vinculos')], ['Defectos', str('flaws', 'defectos')], ['', str('backstory', 'historiadelpersonaje', 'trasfondodelpersonaje')], ['', str('allies')]]);

  const cast = norm(str('spellcastingability2', 'spellcastingability', 'spellcastingability0', 'aptitudmagica'));
  if (cast) out.castAbility = ABILITIES.find((a) => AB[a].includes(cast)) ?? '';
  out.spells = [];
  for (const [k, v] of f) {
    const m = /^spells(10\d+)$/.exec(k), b = /^spellname\d+$/.test(k);
    if ((m || b) && typeof v === 'string' && v.trim() && out.spells.length < 200) { out.spells.push({ level: m ? spellLevel(Number(m[1])) : 1, name: clip(v.trim(), 80), notes: '', prepared: false }); found++; }
  }
  out.slots = base.slots.map((s, i) => { const v = parse(f.get(`slotstotal${19 + i}`)); return v ? { max: Math.min(20, Math.max(0, v)), used: Math.min(Math.max(0, v), Math.max(0, parse(f.get(`slotsremaining${19 + i}`)) ?? 0)) } : s; }); // «Remaining» es la casilla de espacios gastados
  return { name, sheet: parseSheet(out), found };
}
