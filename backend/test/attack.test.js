import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { bonusOf, strike } from '../src/attack.js';
import { damageOf } from '../src/dice.js';
import { start } from './helpers.js';

const seq = (...l) => () => l.shift();
test('lee el daño tal y como se escribe en una hoja', () => {
  for (const [a, b] of [['1d8+3 perforante', '1d8+3'], ['1d8 + 3 perforante + 1d6 fuego', '1d8+3+1d6'], ['1d8+3 (1d10+3 a dos manos)', '1d8+3'], ['1d8+3 o 1d10+3 a dos manos', '1d8+3'], ['1d6−1 cortante', '1d6-1'], ['5 (1d6+2) cortante', '1d6+2'], ['1 perforante', '1'], ['', ''], ['especial', '']]) assert.equal(damageOf(a), b, a);
  assert.equal(bonusOf({ bonus: '+5' }), 5); assert.equal(bonusOf({ bonus: '− 1' }), -1); assert.equal(bonusOf({ bonus: '' }), null);
});
test('acierto, fallo, 20 y 1 naturales y rasgos', () => {
  const a = { name: 'Hacha', bonus: '+5', damage: '1d12+3', notes: '' }, go = (o, ...l) => strike(a, { ac: 15, rand: seq(...l), ...o });
  const h = go({}, 10, 7); assert.equal(h.hit, true); assert.equal(h.total, 15); assert.equal(h.dmg.total, 10); assert.equal(h.crit, undefined);
  const f = go({}, 9, 7); assert.equal(f.hit, false); assert.equal(f.dmg, undefined);
  // El 20 acierta y el 1 falla, diga lo que diga la CA; el crítico dobla los dados y no el número
  const c = go({ ac: 60 }, 20, 4, 5); assert.equal(c.hit, true); assert.equal(c.crit, true); assert.equal(c.dmg.dice.length, 2); assert.equal(c.dmg.total, 12);
  assert.equal(go({ ac: 1 }, 1).hit, false);
  assert.equal(go({ savage: true }, 20, 4, 5, 6).dmg.total, 18); assert.equal(strike({ ...a, notes: 'munición' }, { ac: 15, savage: true, rand: seq(20, 4, 5) }).dmg.dice.length, 2);
  assert.equal(go({ mode: 'adv' }, 3, 14, 1).total, 19); assert.equal(go({ mode: 'dis' }, 3, 14).hit, false);
  const l = go({ lucky: true }, 1, 12, 2); assert.equal(l.hit, true); assert.equal(l.luck, true);
  assert.equal(go({ ac: null }, 12, 2).hit, null); assert.equal(go({ ac: null }, 1).hit, false);
  assert.equal(strike({ ...a, damage: '' }, { ac: 5, rand: seq(12) }).dmg, undefined); assert.throws(() => strike({ ...a, bonus: '' }), { status: 400 });
});

const bar = (value, label = 'Vida') => ({ label, value, max: 50, color: '#d9534a', visible: false });
async function table(t) {
  const s = await start(t), [dm, ana, luis] = [await s.user('dmaster'), await s.user('ana'), await s.user('luis')], c = (await dm.post('/api/campaigns', { name: 'X' })).body; for (const u of [ana, luis]) await u.post(`/api/invites/${c.inviteCode}`);
  const sure = { bonus: '+90', damage: '1d6+2 cortante', notes: '' }; // con +90 solo falla con un 1 natural
  const pc = (await ana.post(`/api/campaigns/${c.id}/characters`, { name: 'Lía', sheet: { ac: 14, multi: 2, hp: { value: 12, max: 20, temp: 3 }, attacks: [{ name: 'Daga', ...sure }, { name: 'Piedra', bonus: '-90', damage: '1d4', notes: '' }, { name: 'Aliento', bonus: '', damage: '2d6', notes: '' }] } })).body;
  const ogre = (await dm.post(`/api/campaigns/${c.id}/characters`, { kind: 'enemy', name: 'Ogro', sheet: { ac: 11, hp: { value: 30, max: 30 }, attacks: [{ name: 'Garrote', ...sure }] } })).body;
  const sc = (await dm.post(`/api/campaigns/${c.id}/scenes`, { name: 'S', width: 700, height: 700 })).body, add = async (b) => (await dm.post(`/api/scenes/${sc.id}/tokens`, { x: 35, y: 35, ...b })).body;
  const tk = { pc: await add({ characterId: pc.id }), ogre: await add({ characterId: ogre.id }), loose: await add({ kind: 'enemy', name: 'Rata', bars: [bar(4)] }), bare: await add({ kind: 'enemy', name: 'Cofre' }), hid: await add({ kind: 'enemy', name: 'ACECHADOR', hidden: true, bars: [bar(9)] }) };
  const [D, A, L] = await Promise.all([dm, ana, luis].map((u) => s.socket(u, c.id))); for (const x of [D, A, L]) await x.next('state');
  /** Ataca las veces que haga falta hasta que no salga ni un 1 ni un 20 natural. */
  const hit = async (X, m, ok = (h) => !h.nat) => { for (;;) { await new Promise((r) => setTimeout(r, 160)); X.send({ t: 'attack', mode: '', ...m }); const [d, a, l] = await Promise.all([D, A, L].map((x) => (m.secret && x !== D ? null : x.next('roll')))); if (d.roll.hits.every(ok)) return [d?.roll, a?.roll, l?.roll]; } };
  const bars = async (id) => (await dm.get(`/api/scenes/${sc.id}`)).body.tokens.find((x) => x.id === id).bars, sheet = async () => (await ana.get(`/api/characters/${pc.id}`)).body.sheet;
  const pay = async (b) => { D.send({ t: 'damage', ...b }); return (await D.next('rolled')).roll; };
  return { s, dm, ana, luis, c, pc, ogre, sc, tk, D, A, L, hit, bars, sheet, pay };
}

test('un ataque: el servidor compara con la CA y el jugador no la recibe', async (t) => {
  const { pc, tk, D, A, L, hit, bars, pay, ana, s, c } = await table(t);
  const [d, a, l] = await hit(A, { as: pc.id, list: [{ i: 0, attack: 'Daga', target: tk.ogre.id }] });
  assert.equal(d.hits[0].ac, 11); assert.equal(d.hits[0].hit, true); assert.equal(d.hits[0].who, 'Ogro'); assert.equal(d.total, d.hits[0].dmg.total); assert.equal(d.name, 'Lía'); assert.equal(d.label, 'Daga');
  for (const x of [a, l]) { assert.deepEqual(Object.keys(x.hits[0]).sort(), ['a', 'dice', 'dmg', 'hit', 'mod', 'total', 'who']); assert.equal(x.hits[0].who, 'Ogro'); }
  assert.equal((await bars(tk.ogre.id))[0].value, 30, 'el daño espera al DM');
  // Se aplica una sola vez aunque llegue dos, y se deshace tal cual
  const k = { list: [{ roll: d.id, i: 0 }] }, n = d.total; D.send({ t: 'damage', ...k }); assert.deepEqual((await pay(k)).hits[0].took, { hp: n });
  D.send({ t: 'roll', expr: '1d4', label: 'fin' }); await D.next('roll', (m) => m.roll.label === 'fin'); assert.equal((await bars(tk.ogre.id))[0].value, 30 - n);
  const seen = (await A.next('rolled')).roll; assert.equal(seen.hits[0].took, undefined); assert.equal(seen.hits[0].ac, undefined);
  const u = await pay({ ...k, undo: true }); assert.equal(u.hits[0].took, undefined); assert.equal((await bars(tk.ogre.id))[0].value, 30);
  assert.equal((await pay({ ...k, skip: true })).hits[0].skip, true); assert.equal((await bars(tk.ogre.id))[0].value, 30);
  // Un jugador no puede aplicar daño
  await pay({ ...k, undo: true }); A.send({ t: 'damage', ...k }); await new Promise((r) => setTimeout(r, 80)); assert.equal((await bars(tk.ogre.id))[0].value, 30);
  // Al volver a entrar tampoco llega nada de más
  const st = await (await s.socket(ana, c.id)).next('state'); assert.ok(st.rolls.some((r) => r.hits)); assert.ok(!/"(ac|tid|life|took|seen)":/.test(JSON.stringify(st.rolls)));
  const [f] = await hit(A, { as: pc.id, list: [{ i: 1, attack: 'Piedra', target: tk.ogre.id }] }); assert.equal(f.hits[0].hit, false); assert.equal(f.hits[0].dmg, undefined); assert.equal(f.total, 0);
  assert.equal(L.seen.filter((m) => m.t === 'error').length, 0);
});

test('varios ataques repartidos, fichas sin CA y objetivos que no se ven', async (t) => {
  const { pc, ogre, tk, D, A, hit, bars, pay } = await table(t);
  const [d, a] = await hit(A, { as: pc.id, list: [{ i: 0, attack: 'Daga', target: tk.ogre.id }, { i: 0, attack: 'Daga', target: tk.loose.id }, { i: 1, attack: 'Piedra', target: tk.bare.id }] });
  assert.deepEqual(d.hits.map((h) => [h.who, h.hit, h.life]), [['Ogro', true, true], ['Rata', null, true], ['Cofre', null, false]]); assert.equal(d.label, 'Ataque múltiple'); assert.equal(a.hits[1].hit, null);
  // Sin CA decide el DM: aplicar es acertar y descartar es fallar. La vida no baja de cero.
  const y = await pay({ list: [{ roll: d.id, i: 1 }] }); assert.equal(y.hits[1].hit, true); assert.equal((await bars(tk.loose.id))[0].value, Math.max(0, 4 - y.hits[1].dmg.total));
  const back = await pay({ list: [{ roll: d.id, i: 1 }], undo: true }); assert.equal(back.hits[1].hit, null); assert.equal((await bars(tk.loose.id))[0].value, 4);
  const no = await pay({ list: [{ roll: d.id, i: 2 }], skip: true }); assert.equal(no.hits[2].hit, false); assert.equal(no.total, d.hits[0].dmg.total + d.hits[1].dmg.total);
  D.send({ t: 'damage', list: [{ roll: d.id, i: 0 }, { roll: 99999, i: 0 }] }); assert.match((await D.next('error')).error, /registro/);
  // Un jugador no puede atacar lo que no ve; si ataca el DM, el nombre no sale
  const err = async (X, m) => { await new Promise((r) => setTimeout(r, 160)); X.send({ t: 'attack', ...m }); return (await X.next('error')).error; };
  assert.match(await err(A, { as: pc.id, list: [{ i: 0, attack: 'Daga', target: tk.hid.id }] }), /vista/);
  assert.match(await err(A, { as: ogre.id, list: [{ i: 0, attack: 'Garrote', target: tk.pc.id }] }), /quién/);
  assert.match(await err(A, { as: pc.id, list: [{ i: 2, attack: 'Aliento', target: tk.ogre.id }] }), /bono/); assert.match(await err(A, { as: pc.id, list: [] }), /ataques/);
  const [q, z] = await hit(D, { as: ogre.id, list: [{ i: 0, attack: 'Garrote', target: tk.hid.id }] }); assert.equal(q.hits[0].who, 'ACECHADOR'); assert.equal(z.hits[0].who, '');
});

test('contra un personaje: vida temporal, Aguante, secreto y deshacer', async (t) => {
  const { ana, pc, ogre, tk, D, A, hit, sheet, pay } = await table(t), list = [{ i: 0, attack: 'Garrote', target: tk.pc.id }];
  const [d] = await hit(D, { as: ogre.id, list }), n = d.total, k = { list: [{ roll: d.id, i: 0 }] };
  const r = await pay(k); assert.deepEqual(r.hits[0].took, { hp: n - Math.min(3, n), temp: Math.min(3, n) }); let h = (await sheet()).hp; assert.equal(h.temp, 3 - Math.min(3, n)); assert.equal(h.value, 12 - (n - Math.min(3, n)));
  assert.equal((await A.next('characters')).characters[0].sheet.hp.value, h.value); await pay({ ...k, undo: true }); assert.deepEqual((await sheet()).hp, { value: 12, max: 20, temp: 3 });
  // Aguante incansable salta también aquí, y deshacer devuelve el uso
  await ana.patch(`/api/characters/${pc.id}`, { sheet: { traits: ['relentless'], hp: { value: 1, max: 20, temp: 0 }, resources: [{ label: 'Aguante', value: 1, max: 1 }] } });
  await pay(k); let q = await sheet(); assert.equal(q.hp.value, 1); assert.equal(q.resources[0].value, 0); await pay({ ...k, undo: true }); q = await sheet(); assert.equal(q.hp.value, 1); assert.equal(q.resources[0].value, 1);
  const [x] = await hit(D, { as: ogre.id, list, secret: true }); assert.equal(x.secret, true); await pay({ list: [{ roll: x.id, i: 0 }], skip: true });
  assert.ok(![...A.seen].some((m) => m.roll?.id === x.id)); 
});

test('la hoja guarda los ataques por acción y el bestiario ya creado los recibe', async (t) => {
  const { ana, pc } = await table(t); assert.equal(pc.sheet.multi, 2);
  const p = (sheet) => ana.patch(`/api/characters/${pc.id}`, { sheet }); assert.equal((await p({ multi: 11 })).status, 400); assert.equal((await p({ multi: 0 })).status, 400);
  const a = (await p({ attacks: [{ name: 'Garra', bonus: '+7', damage: '2d6', times: 2 }, { name: 'Cola', times: 0 }] })).body.sheet.attacks; assert.equal(a[0].times, 2); assert.equal(a[1].times, undefined);
  const db = new DatabaseSync(':memory:'); db.exec('CREATE TABLE characters (id INTEGER, kind TEXT, name TEXT, sheet TEXT)');
  const put = (id, kind, name, ...l) => db.prepare('INSERT INTO characters VALUES (?,?,?,?)').run(id, kind, name, JSON.stringify({ attacks: l.map((n) => ({ name: n })) }));
  put(1, 'enemy', 'Trol', 'Mordisco', 'Garra'); put(2, 'enemy', 'Osobúho', 'Pico', 'Garras'); put(3, 'enemy', 'Trol', 'Porra'); put(4, 'pc', 'Trol', 'Mordisco', 'Garra');
  db.exec(fs.readFileSync(new URL('../migrations/017_multiattack.sql', import.meta.url), 'utf8')); const g = (id) => JSON.parse(db.prepare('SELECT sheet FROM characters WHERE id=?').get(id).sheet);
  assert.equal(g(1).multi, 3); assert.deepEqual(g(1).attacks.map((x) => x.times), [1, 2]); assert.equal(g(2).multi, 2); assert.equal(g(3).multi, undefined); assert.equal(g(4).multi, undefined);
});

test('combate fácil: el daño se resta solo, la tirada sale antes que la vida y no delata a los ocultos', async (t) => {
  const { s, dm, ana, luis, c, pc, ogre, sc, tk, D, A, L, hit, bars, sheet, pay } = await table(t), C = `/api/scenes/${sc.id}/combat`, state = async (u) => { const x = await s.socket(u, c.id), v = await x.next('state'); x.ws.close(); return v; };
  const wire = []; for (const X of [A, L]) X.ws.on('message', (x) => { if (X === A || `${x}`.includes('VAMPIRO')) wire.push(`${x}`); });
  await dm.patch(`/api/campaigns/${c.id}`, { easy: true }); await dm.post(C); await dm.patch(C, { roll: true }); const og = await dm.post(`/api/scenes/${sc.id}/tokens`, { characterId: ogre.id, name: 'Ogro 2', x: 105, y: 35 }).then((r) => r.body); await dm.patch(C, { add: og.id }); await dm.patch(C, { set: { id: og.id, init: 60 } });
  // Varios golpes seguidos al mismo: cada uno resta lo suyo y nada queda por confirmar
  const before = (await bars(tk.ogre.id))[0].value; let start = wire.length; const [d, a] = await hit(A, { as: pc.id, list: [{ i: 0, attack: 'Daga', target: tk.ogre.id }, { i: 1, attack: 'Piedra', target: tk.ogre.id }] }, (h) => h.hit !== null && !h.nat);
  assert.equal(d.steps, true); assert.equal(d.from, tk.pc.id); assert.deepEqual(d.hits[0].took, { hp: d.hits[0].dmg.total }); assert.equal(d.hits[1].took, undefined); assert.ok((await bars(tk.ogre.id))[0].value <= before - d.total);
  // Al jugador le llega qué ficha es, pero ni la CA ni lo restado; y la tirada va antes que la vida
  assert.deepEqual(Object.keys(a.hits[0]).sort(), ['a', 'dice', 'dmg', 'hit', 'mod', 'tid', 'total', 'who']); assert.equal(a.from, tk.pc.id); assert.ok(!/"(ac|took|life|seen|fromSeen)":/.test(wire.slice(start).join()));
  await new Promise((r) => setTimeout(r, 100)); start = wire.length; await hit(D, { as: ogre.id, list: [{ i: 0, attack: 'Garrote', target: tk.pc.id }] }); await A.next('characters'); await new Promise((r) => setTimeout(r, 100)); const l = wire.slice(start).map((m) => JSON.parse(m).t); assert.ok(l.indexOf('roll') >= 0 && l.indexOf('roll') < l.indexOf('scene') && l.indexOf('roll') < l.indexOf('characters')); assert.ok(!l.includes('notice'));
  // Con dos iguales, ataca el que tiene el turno; deshacer devuelve la vida
  const last = (await state(dm)).rolls[0]; assert.equal(last.name, 'Ogro 2'); assert.equal(last.from, og.id); const h1 = (await sheet()).hp; await new Promise((r) => setTimeout(r, 160)); D.send({ t: 'history', op: 'undo' }); await D.next('rolled'); const h2 = (await sheet()).hp; assert.equal(h2.value + h2.temp - h1.value - h1.temp, last.hits[0].took.hp + (last.hits[0].took.temp ?? 0));
  // Sin CA conocida espera al DM, que con decir que acierta ya lo resta
  let r; do { await dm.patch(`/api/tokens/${tk.loose.id}`, { bars: [bar(4)] }); [r] = await hit(A, { as: pc.id, list: [{ i: 0, attack: 'Daga', target: tk.loose.id }] }, () => true); } while (r.hits[0].nat); // un 20 natural acierta sin preguntar
  assert.equal(r.hits[0].hit, null); assert.equal((await bars(tk.loose.id))[0].value, 4); const ok = await pay({ list: [{ roll: r.id, i: 0 }] }); assert.equal(ok.hits[0].hit, true); assert.ok((await bars(tk.loose.id))[0].value < 4);
  // Un oculto ataca: se ve el golpe, pero no quién lo da ni su ficha
  const spy = (await dm.post(`/api/campaigns/${c.id}/characters`, { kind: 'enemy', name: 'VAMPIRO', sheet: { attacks: [{ name: 'Garras', bonus: '+90', damage: '1d4', notes: '' }] } })).body, st = (await dm.post(`/api/scenes/${sc.id}/tokens`, { characterId: spy.id, name: 'VAMPIRO', hidden: true, x: 35, y: 105 })).body;
  start = wire.length; const [v, w] = await hit(D, { as: spy.id, list: [{ i: 0, attack: 'Garras', target: tk.pc.id }] }); assert.equal(v.name, 'VAMPIRO'); assert.equal(v.from, st.id); assert.equal(w.name, 'Alguien que no ves'); assert.equal(w.from, undefined); assert.equal(w.hits[0].tid, tk.pc.id); const out = wire.slice(start).join() + JSON.stringify((await state(luis)).rolls); assert.ok(!out.includes('VAMPIRO') && !out.includes(st.id));
  // En el modo de siempre, el daño espera al DM
  await dm.delete(C); await dm.patch(`/api/campaigns/${c.id}`, { easy: false }); await dm.post(C); const n = (await hit(A, { as: pc.id, list: [{ i: 0, attack: 'Daga', target: tk.ogre.id }] }))[0]; assert.equal(n.steps, undefined); assert.equal(n.hits[0].took, undefined); void ana;
});
