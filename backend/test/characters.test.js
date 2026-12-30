import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { PDFDocument } from 'pdf-lib';
import { openDb } from '../src/db.js';
import { ICONS } from '../src/icons.js';
import { mapFields } from '../src/pdf/fields.js';
import { start } from './helpers.js';

async function setup(t) {
  const s = await start(t); const dm = await s.user('dmaster'), ana = await s.user('ana'), luis = await s.user('luis');
  const c = (await dm.post('/api/campaigns', { name: 'X' })).body;
  for (const u of [ana, luis]) await u.post(`/api/invites/${c.inviteCode}`);
  const pc = (await ana.post(`/api/campaigns/${c.id}/characters`, { name: 'Lía', kind: 'enemy', sheet: { hp: { value: 9, max: 12 }, resources: [{ label: 'Maná', value: 3, max: 5 }], notes: 'secreto' } })).body;
  const gob = (await dm.post(`/api/campaigns/${c.id}/characters`, { name: 'Goblin', kind: 'enemy', sheet: { hp: { value: 7, max: 7 } } })).body;
  const sc = (await dm.post(`/api/campaigns/${c.id}/scenes`, { name: 'S' })).body;
  return { s, dm, ana, luis, c, pc, gob, sc };
}

test('permisos: cada jugador edita la suya, el DM todas y los enemigos no se ven', async (t) => {
  const { dm, ana, luis, c, pc, gob } = await setup(t);
  assert.equal(pc.kind, 'pc'); assert.equal(pc.ownerId, ana.user.id); // el jugador no puede crear enemigos
  assert.equal((await ana.patch(`/api/characters/${pc.id}`, { sheet: { ac: 15 } })).body.sheet.ac, 15);
  assert.equal((await dm.patch(`/api/characters/${pc.id}`, { sheet: { ac: 16 } })).body.sheet.hp.value, 9); // cambio parcial
  assert.equal((await luis.patch(`/api/characters/${pc.id}`, { sheet: { ac: 1 } })).status, 403);
  const seen = (await luis.get(`/api/characters/${pc.id}`)).body;
  assert.equal(seen.sheet, null); assert.ok(!JSON.stringify(seen).includes('secreto'));
  assert.equal((await luis.get(`/api/characters/${gob.id}`)).status, 404);
  assert.deepEqual((await luis.get(`/api/campaigns/${c.id}/characters`)).body.map((x) => x.name), ['Lía']);
  assert.equal((await ana.patch(`/api/characters/${pc.id}`, { ownerId: luis.user.id })).status, 403);
  assert.equal((await dm.patch(`/api/characters/${pc.id}`, { ownerId: luis.user.id })).body.ownerId, luis.user.id);
});

test('valida la ficha', async (t) => {
  const { ana, pc } = await setup(t);
  for (const sheet of [{ ac: 'x' }, { level: 99 }, { attacks: Array(31).fill({ name: 'a' }) }, { skills: { stealth: 7 } }, { hp: null }, [], { slots: [] }])
    assert.equal((await ana.patch(`/api/characters/${pc.id}`, { sheet })).status, 400, JSON.stringify(sheet).slice(0, 40));
});

test('la ficha del tablero y la hoja del jugador comparten vida; los enemigos no', async (t) => {
  const { dm, ana, sc, pc, gob } = await setup(t);
  const add = (id) => dm.post(`/api/scenes/${sc.id}/tokens`, { characterId: id });
  const tk = (await add(pc.id)).body;
  assert.deepEqual(tk.bars.map((b) => [b.label, b.value, b.max]), [['Vida', 9, 12], ['Maná', 3, 5]]);
  assert.equal((await add(pc.id)).status, 400);
  await dm.patch(`/api/tokens/${tk.id}`, { bars: tk.bars.map((b, i) => ({ ...b, value: i ? 1 : -4 })), name: 'Otro' });
  const after = (await ana.get(`/api/characters/${pc.id}`)).body;
  assert.equal(after.sheet.hp.value, 0); assert.equal(after.sheet.resources[0].value, 1); assert.equal(after.name, 'Lía');
  const g1 = (await add(gob.id)).body, g2 = (await add(gob.id)).body;
  await dm.patch(`/api/tokens/${g1.id}`, { bars: [{ ...g1.bars[0], value: 1 }] });
  assert.equal((await dm.get(`/api/scenes/${sc.id}`)).body.tokens.find((x) => x.id === g2.id).bars[0].value, 7);
});

/** PDF con los nombres de campo de la hoja oficial 5e (incluidos sus espacios finales). */
export async function officialPdf() {
  const pdf = await PDFDocument.create(); const page = pdf.addPage(); const form = pdf.getForm();
  const T = { CharacterName: 'Lía Vientogrís', ClassLevel: 'Pícara 3', 'Race ': 'Elfa', Background: 'Criminal', Alignment: 'CN', STR: '8', STRmod: '-1', DEX: '+3', 'DEXmod ': '17', CON: '14', INT: '12', WIS: '10', CHA: '13', ProfBonus: '+2', AC: '14', Initiative: '+3', Speed: '30', HPMax: '24', HPCurrent: '18', HDTotal: '3d8',
    'Stealth ': '+7', Acrobatics: '+5', 'Wpn Name': 'Estoque', 'Wpn1 AtkBonus': '+5', 'Wpn1 Damage': '1d8+3 perforante', 'Wpn Name 2': 'Arco corto', 'Wpn2 AtkBonus ': '+5', 'Wpn2 Damage ': '1d6+3', GP: '1,250', Equipment: 'Ganzúas', 'Features and Traits': 'Ataque furtivo 2d6', 'PersonalityTraits ': 'Desconfiada', 'Spells 1014': 'Mano de mago', 'Spells 1015': 'Disfrazarse' };
  Object.entries(T).forEach(([k, v]) => { const f = form.createTextField(k); f.setText(v); f.addToPage(page, { width: 50, height: 10 }); });
  for (const [n, on] of [[18, 1], [20, 1], [23, 1], [39, 1], [30, 0]]) { const c = form.createCheckBox(`Check Box ${n}`); c.addToPage(page, { width: 9, height: 9 }); if (on) c.check(); }
  return Buffer.from(await pdf.save());
}
test('importa la hoja oficial en PDF', async (t) => {
  const { ana } = await setup(t);
  const r = await ana.post('/api/characters/import-pdf', await officialPdf(), { 'content-type': 'application/pdf' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const { name, sheet: s } = r.body;
  assert.equal(name, 'Lía Vientogrís'); assert.equal(s.className, 'Pícara'); assert.equal(s.level, 3); assert.equal(s.race, 'Elfa');
  assert.deepEqual(s.abilities, { str: 8, dex: 17, con: 14, int: 12, wis: 10, cha: 13 }); // DEX con modificador y puntuación intercambiados
  assert.deepEqual(s.saves, ['dex', 'int']);
  assert.deepEqual(s.skills, { acrobatics: 1, stealth: 2 }); // pericia deducida del total
  assert.deepEqual(s.hp, { max: 24, value: 18, temp: 0 }); assert.equal(s.initBonus, 0); assert.equal(s.profBonus, null);
  assert.deepEqual(s.hitDice, { value: 3, max: 3, die: 8 }); assert.equal(s.money.gp, 1250); assert.equal(s.attacks[1].damage, '1d6+3');
  assert.deepEqual(s.spells.map((x) => [x.level, x.name]), [[0, 'Mano de mago'], [1, 'Disfrazarse']]);
  assert.match(s.story, /Personalidad: Desconfiada/);
});
test('avisa si el PDF no tiene campos, no se reconoce o no es un PDF', async (t) => {
  const { ana } = await setup(t); const send = (b) => ana.post('/api/characters/import-pdf', b, { 'content-type': 'application/pdf' });
  const flat = await PDFDocument.create(); flat.addPage();
  let r = await send(Buffer.from(await flat.save())); assert.equal(r.status, 422); assert.match(r.body.error, /no tiene campos/);
  const odd = await PDFDocument.create(); const f = odd.getForm().createTextField('factura'); f.setText('99'); f.addToPage(odd.addPage());
  r = await send(Buffer.from(await odd.save())); assert.equal(r.status, 422); assert.match(r.body.error, /No se reconocen/);
  assert.equal((await send(Buffer.from('hola'))).status, 415);
  assert.equal((await send(Buffer.from('%PDF-1.4 basura'))).status, 422);
});
test('valores raros en el PDF no rompen la importación', () => {
  const r = mapFields({ CharacterName: 'x'.repeat(500), ClassLevel: 'Mago 5 / Clérigo 40', STR: '999', AC: '—', HPMax: '-5', Speed: '9', XP: '12.500', HDTotal: '99999d6' });
  assert.equal(r.name.length, 60); assert.equal(r.sheet.level, 30); assert.equal(r.sheet.abilities.str, 40); assert.equal(r.sheet.ac, 10); assert.equal(r.sheet.speed, '9 m'); assert.equal(r.sheet.xp, 12500); assert.equal(r.sheet.hitDice.max, 60);
});

test('iconos: por defecto, a elegir y sin gastar cuota', async (t) => {
  const { s, dm, ana, c, pc, gob, sc } = await setup(t), tk = async (b) => (await dm.post(`/api/scenes/${sc.id}/tokens`, b)).body;
  assert.equal(pc.portraitId, null); assert.equal(gob.portraitId, 'ico:generico'); // sin elegir nada: inicial para el jugador, genérico para el resto
  const lobo = (await dm.post(`/api/campaigns/${c.id}/characters`, { name: 'Lobo', kind: 'enemy', portraitId: 'ico:lobo' })).body, l1 = await tk({ characterId: lobo.id });
  assert.equal(l1.imageId, 'ico:lobo'); assert.equal((await tk({ kind: 'npc', name: 'Posadera' })).imageId, 'ico:generico'); assert.equal((await tk({ kind: 'pc', name: 'Invitado' })).imageId, null);
  const p1 = await tk({ characterId: pc.id }); await ana.patch(`/api/characters/${pc.id}`, { portraitId: 'ico:mago' });
  assert.equal((await dm.get(`/api/scenes/${sc.id}`)).body.tokens.find((x) => x.id === p1.id).imageId, 'ico:mago'); // la ficha sigue a la hoja
  assert.equal((await ana.patch(`/api/characters/${pc.id}`, { sheet: { ac: 13 } })).body.portraitId, 'ico:mago');
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(300)]), img = (await dm.req('POST', '/api/assets?kind=image&name=x', png)).body;
  const set = async (imageId) => (await dm.patch(`/api/tokens/${l1.id}`, { imageId })).body.imageId;
  assert.equal(await set(img.id), img.id); assert.equal((await dm.patch(`/api/tokens/${l1.id}`, { x: 9 })).body.imageId, img.id); assert.equal(await set('ico:trol'), 'ico:trol'); assert.equal(await set(null), 'ico:generico');
  for (const bad of ['ico:nada', 'ico:../server', 'ico:']) { assert.equal((await dm.patch(`/api/tokens/${l1.id}`, { imageId: bad })).status, 400); assert.equal((await dm.get(`/api/media/${encodeURIComponent(bad)}`)).status, 404); }
  const r = await ana.get('/api/media/ico:lobo'); assert.equal(r.status, 200); assert.match(r.headers.get('content-type'), /svg/); assert.equal((await fetch(`${s.base}/api/media/ico:lobo`)).status, 401);
  assert.equal((await ana.get('/api/assets')).body.usedBytes, 0);
});

test('imagen de detalle: siempre hay una, se elige y no delata a nadie', async (t) => {
  const { s, dm, ana, c, pc, sc } = await setup(t), tk = async (b) => (await dm.post(`/api/scenes/${sc.id}/tokens`, b)).body, sheet = async (id) => (await dm.get(`/api/characters/${id}`)).body, token = async (id) => (await dm.get(`/api/scenes/${sc.id}`)).body.tokens.find((x) => x.id === id);
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(300)]), up = async (u) => (await u.req('POST', '/api/assets?kind=image&name=x', png)).body.id;
  // Deducida: la de su clase, la de su icono o su propia imagen
  for (const [className, want] of [['', 'generico'], ['Pícara 3 / Maga 1', 'picaro'], ['Clérigo', 'clerigo'], ['Exploradora', 'explorador'], ['Artífice / Druida', 'druida']]) { await ana.patch(`/api/characters/${pc.id}`, { sheet: { className } }); assert.equal((await sheet(pc.id)).detailId, `det:${want}`, className); }
  const lobo = (await dm.post(`/api/campaigns/${c.id}/characters`, { name: 'Lobo', kind: 'enemy', portraitId: 'ico:lobo' })).body, l = await tk({ characterId: lobo.id }), p = await tk({ characterId: pc.id });
  assert.equal(lobo.detailId, 'det:lobo'); assert.equal(l.detailId, 'det:lobo'); assert.equal(p.detailId, 'det:druida'); assert.equal(lobo.detailSet, false);
  const mine = await up(ana); await ana.patch(`/api/characters/${pc.id}`, { portraitId: mine }); assert.equal((await sheet(pc.id)).detailId, mine); assert.equal((await token(p.id)).detailId, mine);
  // Elegida: el jugador en la suya, el DM en cualquiera; las fichas siguen a su hoja
  assert.equal((await ana.patch(`/api/characters/${pc.id}`, { detailId: 'det:mago' })).body.detailId, 'det:mago'); assert.equal((await token(p.id)).detailId, 'det:mago'); assert.equal((await ana.patch(`/api/characters/${pc.id}`, { sheet: { ac: 12 } })).body.detailId, 'det:mago');
  const big = await up(dm); await dm.patch(`/api/characters/${lobo.id}`, { detailId: big }); assert.equal((await token(l.id)).detailId, big);
  for (const bad of ['det:nada', 'det:../lobo', 'ico:lobo', mine]) assert.equal((await dm.patch(`/api/characters/${lobo.id}`, { detailId: bad })).status, 400, bad);
  // Con otra imagen que su hoja (un disfraz) no enseña la de la hoja; y la puesta en la ficha manda
  await dm.patch(`/api/tokens/${l.id}`, { name: 'Posadera', imageId: 'ico:guardia' }); assert.equal((await token(l.id)).detailId, 'det:guardia');
  await dm.patch(`/api/tokens/${l.id}`, { detailId: 'det:sectario' }); assert.equal((await token(l.id)).detailId, 'det:sectario'); await dm.patch(`/api/tokens/${l.id}`, { detailId: null }); assert.equal((await token(l.id)).detailId, 'det:guardia');
  // El jugador: nada de lo oculto, y sin saber si es deducida
  await dm.patch(`/api/tokens/${l.id}`, { hidden: true, detailId: big }); const A = await s.socket(ana, c.id), st = await A.next('state'); assert.ok(!JSON.stringify(st).includes(big)); assert.deepEqual(st.scene.tokens.map((x) => [x.detailId, x.detailSet]), [['det:mago', undefined]]);
  // Al duplicar el escenario se conserva; las láminas existen, pesan poco y no gastan cuota
  const dup = (await dm.post(`/api/scenes/${sc.id}/duplicate`)).body; assert.deepEqual(dup.tokens.map((x) => x.detailId).sort(), [big, 'det:mago'].sort());
  for (const i of ICONS) { const r = await ana.get(`/api/media/det:${i}`); assert.equal(r.status, 200, i); assert.match(r.headers.get('content-type'), /webp/); assert.ok(r.buf.length < 100 * 1024, i); }
  assert.equal(ICONS.size, 33); assert.equal((await ana.get(`/api/media/${encodeURIComponent('det:../lobo')}`)).status, 404); assert.equal((await ana.get('/api/assets')).body.usedBytes, png.length);
});

test('al actualizar, las criaturas del bestiario que ya estaban reciben su icono', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rol-')), file = path.join(dir, 'a.db'), M = new URL('../migrations/', import.meta.url); t.after(() => fs.rmSync(dir, { recursive: true }));
  const raw = new DatabaseSync(file); raw.exec('CREATE TABLE schema_migrations (version TEXT PRIMARY KEY, applied_at TEXT NOT NULL)');
  for (const f of fs.readdirSync(M).sort().filter((x) => x < '015')) { raw.exec(fs.readFileSync(new URL(f, M), 'utf8')); raw.prepare('INSERT INTO schema_migrations VALUES (?,?)').run(f, ''); }
  raw.exec(`PRAGMA foreign_keys=OFF; INSERT INTO characters VALUES ('a','c',NULL,'enemy','Araña gigante',NULL,'{}',''),('b','c',NULL,'enemy','Lord Oscuro',NULL,'{}',''),('d','c','u','pc','Lobo',NULL,'{}','');
    INSERT INTO tokens(id,scene_id,character_id,kind,name,x,y,created_at) VALUES ('t','s','a','enemy','Araña gigante 2',0,0,''),('u','s','d','pc','Lobo',0,0,'')`); raw.close();
  const db = openDb(file); t.after(() => db.close());
  assert.deepEqual(db.all('SELECT id, icon FROM characters UNION ALL SELECT id, icon FROM tokens').map((x) => [x.id, x.icon]), [['a', 'arana-gigante'], ['b', null], ['d', null], ['t', 'arana-gigante'], ['u', null]]);
});
