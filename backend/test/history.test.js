import assert from 'node:assert/strict';
import test from 'node:test';
import { start } from './helpers.js';

const bar = (value) => ({ label: 'Vida', value, max: 50, color: '#d9534a', visible: false }), wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** Mesa en combate: Lía (de Ana), un ogro con hoja, una rata con contador y un acechador oculto. */
async function table(t) {
  const s = await start(t), [dm, ana] = [await s.user('dmaster'), await s.user('ana')], c = (await dm.post('/api/campaigns', { name: 'X', easy: false })).body; await ana.post(`/api/invites/${c.inviteCode}`);
  const sure = { bonus: '+90', damage: '1d6+2 cortante', notes: '' };
  const pc = (await ana.post(`/api/campaigns/${c.id}/characters`, { name: 'Lía', sheet: { ac: 14, hp: { value: 12, max: 20, temp: 3 }, attacks: [{ name: 'Daga', ...sure }] } })).body;
  const ogre = (await dm.post(`/api/campaigns/${c.id}/characters`, { kind: 'npc', name: 'Ogro', sheet: { ac: 11, hp: { value: 30, max: 30 }, attacks: [{ name: 'Garrote', ...sure, damage: '6d6+4 contundente' }] } })).body;
  const sc = (await dm.post(`/api/campaigns/${c.id}/scenes`, { name: 'S', width: 700, height: 700 })).body, add = async (b) => (await dm.post(`/api/scenes/${sc.id}/tokens`, { x: 35, y: 35, ...b })).body;
  const tk = { pc: await add({ characterId: pc.id }), ogre: await add({ characterId: ogre.id }), rat: await add({ kind: 'enemy', name: 'Rata', bars: [bar(40)] }), hid: await add({ kind: 'enemy', name: 'ACECHADOR', hidden: true, bars: [bar(9)] }) };
  const C = `/api/scenes/${sc.id}/combat`, [D, A] = [await s.socket(dm, c.id), await s.socket(ana, c.id)]; await D.next('state'); await A.next('state');
  const state = async (u = dm) => { const x = await s.socket(u, c.id), st = await x.next('state'); x.ws.close(); return st; }, hist = async () => (await state()).scene.history, token = async (id) => (await dm.get(`/api/scenes/${sc.id}`)).body.tokens.find((x) => x.id === id);
  const sheet = async () => (await ana.get(`/api/characters/${pc.id}`)).body.sheet, go = async (op) => { D.send({ t: 'history', op }); await wait(60); };
  /** Ataca hasta que no salga ni un 1 ni un 20 natural. */
  const hit = async (X, as, attack, target, extra = {}) => { for (;;) { await wait(160); X.send({ t: 'attack', mode: '', as, list: [{ i: 0, attack, target }], ...extra }); const { roll } = await D.next('roll'); if (!roll.hits[0].nat) return roll; } };
  const pay = async (roll) => { D.send({ t: 'damage', list: [{ roll: roll.id, i: 0 }] }); return (await D.next('rolled', (m) => m.roll.id === roll.id && m.roll.hits[0].took)).roll; };
  return { s, dm, ana, c, pc, ogre, sc, tk, C, D, A, state, hist, token, sheet, go, hit, pay };
}

test('deshacer, rehacer y relanzar un ataque con su daño', async (t) => {
  const { dm, ana, pc, ogre, tk, C, D, A, state, hist, sheet, go, hit, pay } = await table(t);
  assert.equal((await state()).scene.history, undefined, 'sin combate no hay historial'); await dm.post(C);
  assert.deepEqual(await hist(), { undo: null, redo: null, again: 'tirar la iniciativa' });
  const r = await hit(D, ogre.id, 'Garrote', tk.pc.id), k = (await pay(r)).hits[0], after = await sheet(); assert.equal(k.took.temp, 3); assert.ok(k.took.hp > 0); assert.deepEqual([after.hp.value, after.hp.temp], [12 - k.took.hp, 0]);
  // El daño confirmado va dentro del ataque: un solo paso
  assert.equal((await hist()).undo, 'Ogro ataca a Lía');
  // Ana cambia otra cosa de su hoja y se cura 1: deshacer no lo toca, ni cuenta como acción del combate
  await ana.patch(`/api/characters/${pc.id}`, { sheet: { ...after, ac: 17, hp: { ...after.hp, value: after.hp.value + 1 } } }); assert.equal((await hist()).undo, 'Ogro ataca a Lía');
  await go('undo'); let z = await sheet(); assert.deepEqual([z.hp.value, z.hp.temp, z.ac], [13, 3, 17]); assert.equal((await hist()).redo, 'Ogro ataca a Lía'); assert.equal((await hist()).again, 'Ogro ataca a Lía');
  // La tirada queda tachada para todos, y a Ana no le llega nada que no supiera
  const seen = (await A.next('rolled', (m) => m.roll.undone)).roll; assert.equal(seen.id, r.id); assert.ok(!/"(ac|tid|life|took)":/.test(JSON.stringify(seen))); assert.equal((await state(ana)).rolls.find((x) => x.id === r.id).undone, true);
  D.send({ t: 'damage', list: [{ roll: r.id, i: 0 }], undo: true }); await wait(60); assert.equal((await sheet()).hp.value, 13, 'una tirada deshecha no se toca');
  // Rehacer: los mismos dados y el mismo daño
  await go('redo'); z = await sheet(); assert.deepEqual([z.hp.value, z.hp.temp], [after.hp.value + 1, 0]); const back = (await state()).rolls.find((x) => x.id === r.id); assert.equal(back.undone, undefined); assert.deepEqual(back.hits[0].dmg, r.hits[0].dmg); assert.equal((await hist()).redo, null);
  // Relanzar sin nada deshecho: deshace el último y lo vuelve a tirar
  D.seen.length = 0; await go('again'); const n = (await D.next('roll')).roll; assert.notEqual(n.id, r.id); assert.equal(n.hits[0].who, 'Lía'); assert.equal((await sheet()).hp.value, 13); const h = await hist(); assert.deepEqual([h.undo, h.redo], ['Ogro ataca a Lía', null]);
  assert.equal((await state()).rolls.find((x) => x.id === r.id).undone, true);
  // Relanzar lo deshecho, también el ataque de un jugador, en su nombre
  const a = await hit(A, pc.id, 'Daga', tk.ogre.id); await go('undo'); D.seen.length = 0; await go('again'); const b = (await D.next('roll')).roll; assert.equal(b.name, 'Lía'); assert.equal(b.by, a.by); assert.equal(b.dm, false);
  // Un jugador no puede
  A.send({ t: 'history', op: 'undo' }); await wait(60); assert.equal((await hist()).undo, 'Lía ataca a Ogro');
});

test('turnos, movimientos, vida y estados; la acción nueva borra lo que quedaba por rehacer', async (t) => {
  const { dm, pc, tk, C, D, A, state, hist, token, sheet, go } = await table(t); await dm.post(C); const now = async () => (await state()).scene.combat;
  // Movimiento
  D.send({ t: 'move', id: tk.rat.id, x: 245, y: 245 }); await wait(60); assert.equal((await hist()).undo, 'mover a Rata'); assert.equal((await hist()).again, null); await go('undo'); assert.deepEqual([(await token(tk.rat.id)).x, (await token(tk.rat.id)).y], [35, 35]); await go('again'); assert.equal((await token(tk.rat.id)).x, 245, 'sin dados, relanzar es rehacer');
  A.send({ t: 'move', id: tk.pc.id, x: 105, y: 105 }); await wait(60); await go('undo'); assert.equal((await token(tk.pc.id)).x, 35);
  // Contadores y estados de una ficha, y la vida de una hoja
  await dm.patch(`/api/tokens/${tk.rat.id}`, { bars: [bar(31)] }); assert.deepEqual([(await hist()).undo, (await hist()).redo], ['vida de Rata −9', null]); await dm.patch(`/api/tokens/${tk.rat.id}`, { conditions: ['Derribado'] }); assert.equal((await hist()).undo, 'estados de Rata');
  const sh = await sheet(); await dm.patch(`/api/characters/${pc.id}`, { sheet: { ...sh, hp: { ...sh.hp, value: 7 } } }); assert.equal((await hist()).undo, 'vida de Lía −5');
  await go('undo'); await go('undo'); await go('undo'); assert.equal((await sheet()).hp.value, 12); assert.deepEqual((await token(tk.rat.id)).conditions, []); assert.equal((await token(tk.rat.id)).bars[0].value, 40);
  await go('redo'); await go('redo'); assert.deepEqual((await token(tk.rat.id)).conditions, ['Derribado']); assert.equal((await token(tk.rat.id)).bars[0].value, 31);
  // Turno: de vuelta al mismo sitio y a la misma ronda
  const a = await now(); await dm.patch(C, { next: 1 }); const b = await now(); assert.notEqual(a.current, b.current); assert.deepEqual([(await hist()).undo, (await hist()).redo], ['pasar turno', null]); await go('undo'); assert.deepEqual(await now(), a); await go('redo'); assert.deepEqual(await now(), b);
  // Iniciativa: la suelta de un jugador y la de todos
  A.send({ t: 'roll', expr: '1d20', label: 'Iniciativa', as: pc.id, init: true }); await D.next('roll'); await wait(60); assert.equal((await hist()).undo, 'iniciativa de Lía'); await go('undo'); assert.equal((await now()).order.find((o) => o.id === tk.pc.id).init, null); D.seen.length = 0; await go('again'); const n = (await D.next('roll')).roll.total; assert.equal((await now()).order.find((o) => o.id === tk.pc.id).init, n);
  // Lo que cambia fuera del combate no se apunta, y terminarlo lo borra todo
  await dm.delete(C); await dm.post(C); assert.deepEqual(await hist(), { undo: null, redo: null, again: 'tirar la iniciativa' }); const was = JSON.stringify((await now()).order); for (let i = 0; i < 6 && JSON.stringify((await now()).order) === was; i++) await go('again'); assert.notEqual(JSON.stringify((await now()).order), was);
});

test('hasta 50 acciones, aguanta un reinicio y no enseña lo oculto', async (t) => {
  const { s, dm, ana, tk, C, D, A, state, hist, token, go, hit, ogre } = await table(t); await dm.post(C); A.seen.length = 0;
  for (let i = 1; i <= 60; i++) D.send({ t: 'move', id: tk.rat.id, x: i * 10, y: 35 }); await wait(1100); // el servidor corta a partir de 80 mensajes por segundo
  assert.equal(s.db.get('SELECT COUNT(*) AS n FROM history').n, 50);
  for (let i = 0; i < 55; i++) D.send({ t: 'history', op: 'undo' }); await wait(400); assert.equal((await token(tk.rat.id)).x, 100); assert.equal((await hist()).undo, null); assert.equal((await hist()).redo, 'mover a Rata'); assert.ok(D.seen.some((m) => m.error === 'No hay nada que deshacer'));
  // Todo está en la base de datos: un proceso nuevo sigue donde estaba
  const { historyOf } = await import('../src/history.js'), id = s.db.get('SELECT scene_id FROM history').scene_id; assert.equal(historyOf(s.db, id).redo, 'mover a Rata');
  // Lo que hace un oculto, y un ataque en secreto, ni se nombran al jugador al deshacerlos
  D.send({ t: 'move', id: tk.hid.id, x: 300, y: 300 }); await wait(60); await go('undo'); const q = await hit(D, ogre.id, 'Garrote', tk.hid.id, { secret: true }); await go('undo'); await go('redo');
  const all = JSON.stringify([A.seen, await state(ana)]); assert.ok(!all.includes('ACECHADOR')); assert.ok(!all.includes('"history"')); assert.ok(!A.seen.some((m) => m.roll?.id === q.id));
});
