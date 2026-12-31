import assert from 'node:assert/strict';
import test from 'node:test';
import { start } from './helpers.js';

test('iniciativa, turnos y rondas sin revelar a los ocultos', async (t) => {
  const s = await start(t); const dm = await s.user('dmaster'), ana = await s.user('ana');
  const c = (await dm.post('/api/campaigns', { name: 'X', easy: false })).body; await ana.post(`/api/invites/${c.inviteCode}`);
  const sc = (await dm.post(`/api/campaigns/${c.id}/scenes`, { name: 'Uno' })).body, C = `/api/scenes/${sc.id}/combat`;
  assert.equal((await dm.post(C)).status, 400);
  const pc = (await ana.post(`/api/campaigns/${c.id}/characters`, { name: 'Lía', sheet: { abilities: { dex: 18 } } })).body;
  const add = async (b) => (await dm.post(`/api/scenes/${sc.id}/tokens`, b)).body;
  const lia = await add({ characterId: pc.id }), gob = await add({ kind: 'enemy', name: 'Goblin' }), esp = await add({ kind: 'enemy', name: 'ESPIA', hidden: true });
  const A = await s.socket(ana, c.id), D = await s.socket(dm, c.id); await A.next('state'); await D.next('state');
  assert.equal((await ana.post(C)).status, 403); await dm.post(C);
  let d = (await D.next('scene')).scene.combat, a = (await A.next('scene')).scene.combat;
  assert.equal(d.order.length, 3); assert.equal(d.order.find((o) => o.id === lia.id).init, null); assert.ok(d.order.find((o) => o.id === gob.id).init >= 1);
  assert.deepEqual(a.order.map((o) => o.id).sort(), [lia.id, gob.id].sort()); assert.ok(!JSON.stringify(a).includes(esp.id));
  // La tirada desde la hoja se apunta sola, una vez
  A.send({ t: 'roll', expr: '1d20+4', label: 'Iniciativa', as: pc.id, init: true }); const total = (await A.next('roll')).roll.total; assert.equal((await A.next('scene')).scene.combat.order.find((o) => o.id === lia.id).init, total);
  const set = (id, init) => dm.patch(C, { set: { id, init } }); await set(esp.id, 30); await set(gob.id, 20); await set(lia.id, 10);
  d = (await D.next('scene', (m) => m.scene.combat.order.at(-1)?.init === 10 && m.scene.combat.order[0].init === 30)).scene.combat; assert.equal(d.current, esp.id);
  const cur = async () => { const st = (await (await s.socket(ana, c.id)).next('state')).scene.combat, sd = (await (await s.socket(dm, c.id)).next('state')).scene.combat; return [st.current, sd.current, sd.round]; };
  assert.deepEqual(await cur(), [null, esp.id, 1]);
  await dm.patch(C, { next: 1 }); assert.deepEqual(await cur(), [gob.id, gob.id, 1]); await dm.patch(C, { next: 1 }); await dm.patch(C, { next: 1 }); assert.deepEqual(await cur(), [null, esp.id, 2]);
  await dm.patch(C, { next: -1 }); assert.deepEqual(await cur(), [lia.id, lia.id, 1]);
  await dm.patch(C, { remove: lia.id }); assert.deepEqual((await cur()).slice(1), [esp.id, 2]);
  await dm.delete(`/api/tokens/${esp.id}`); await dm.patch(C, { next: 1 }); assert.equal((await cur())[1], gob.id);
  await dm.delete(C); assert.equal((await (await s.socket(ana, c.id)).next('state')).scene.combat, null); assert.equal((await dm.patch(C, { next: 1 })).status, 409);
});

test('combate fácil: la iniciativa de todos a la vez, sin delatar a los ocultos', async (t) => {
  const s = await start(t), dm = await s.user('dmaster'), ana = await s.user('ana'), c = (await dm.post('/api/campaigns', { name: 'X' })).body; await ana.post(`/api/invites/${c.inviteCode}`);
  assert.equal(c.easy, true, 'las campañas nuevas empiezan con él'); assert.equal((await dm.patch(`/api/campaigns/${c.id}`, { name: 'Y' })).body.easy, true);
  const sc = (await dm.post(`/api/campaigns/${c.id}/scenes`, { name: 'Uno' })).body, C = `/api/scenes/${sc.id}/combat`, add = async (b) => (await dm.post(`/api/scenes/${sc.id}/tokens`, b)).body;
  const pc = (await ana.post(`/api/campaigns/${c.id}/characters`, { name: 'Lía', sheet: { abilities: { dex: 18 }, initBonus: 2, traits: ['lucky'] } })).body, lia = await add({ characterId: pc.id }), gob = await add({ kind: 'enemy', name: 'Goblin' }), esp = await add({ kind: 'enemy', name: 'ESPIA', hidden: true });
  const A = await s.socket(ana, c.id), D = await s.socket(dm, c.id); await A.next('state'); await D.next('state'); await dm.post(C);
  let d = (await D.next('scene')).scene; assert.deepEqual([d.combat.easy, d.combat.wait, d.combat.current], [true, true, null]); assert.ok(d.combat.order.every((o) => o.init === null)); assert.equal(d.history.again, null);
  // Mientras se espera no se pasa turno, ni cuenta la que tire un jugador por su cuenta; sí se puede añadir a alguien
  assert.equal((await dm.patch(C, { next: 1 })).status, 409); A.send({ t: 'roll', expr: '1d20', label: 'Iniciativa', as: pc.id, init: true }); await A.next('roll'); const orc = await add({ kind: 'npc', name: 'Orco' }); await dm.patch(C, { add: orc.id });
  assert.equal((await ana.patch(C, { roll: true })).status, 403); A.seen.length = D.seen.length = 0; await dm.patch(C, { roll: true });
  const all = (await D.next('initiative')).dice, seen = (await A.next('initiative')).dice; assert.deepEqual(all.map((x) => x.name).sort(), ['ESPIA', 'Goblin', 'Lía', 'Orco']); assert.deepEqual(seen.map((x) => x.name).sort(), ['Goblin', 'Lía', 'Orco']); assert.ok(!JSON.stringify(A.seen).includes(esp.id));
  for (const x of seen) assert.deepEqual(x, all.find((y) => y.id === x.id)); const L = all.find((x) => x.id === lia.id); assert.equal(L.mod, 6); assert.equal(L.total, L.v + 6); assert.equal(L.by, ana.user.id); assert.equal(all.find((x) => x.id === gob.id).by, undefined);
  // El aviso llega antes que el orden, y el orden es el de los dados
  const S = await A.next('scene'); assert.equal(S.scene.combat.wait, undefined); for (const o of S.scene.combat.order) assert.equal(o.init, all.find((x) => x.id === o.id).total); assert.equal((await dm.patch(C, { roll: true })).status, 409);
  // Relanzar tira otra vez la de todos. Quien llega después tira solo la suya
  D.seen.length = 0; D.send({ t: 'history', op: 'again' }); assert.equal((await D.next('initiative')).dice.length, 4);
  const luis = await s.user('luis'); await luis.post(`/api/invites/${c.inviteCode}`); const pj = (await luis.post(`/api/campaigns/${c.id}/characters`, { name: 'Tor' })).body, tor = await add({ characterId: pj.id }); await dm.patch(C, { add: tor.id });
  const last = async () => { const x = await s.socket(dm, c.id), st = (await x.next('state')).scene; x.ws.close(); return st; }; assert.equal((await last()).combat.order.find((o) => o.id === tor.id).init, null);
  const Q = await s.socket(luis, c.id); await Q.next('state'); Q.send({ t: 'roll', expr: '1d20', label: 'Iniciativa', as: pj.id, init: true }); const n = (await Q.next('roll')).roll.total; assert.equal((await last()).combat.order.find((o) => o.id === tor.id).init, n);
  // Al quitar el ajuste, el siguiente combate es el de siempre
  assert.equal((await dm.patch(`/api/campaigns/${c.id}`, { easy: false })).body.easy, false); await dm.delete(C); await dm.post(C); assert.equal((await last()).combat.easy, undefined); assert.equal((await last()).combat.wait, undefined);
});

test('combate fácil: el objetivo a la vista de todos y el fin del turno de cada uno', async (t) => {
  const s = await start(t), dm = await s.user('dmaster'), ana = await s.user('ana'), out = await s.user('fuera'), c = (await dm.post('/api/campaigns', { name: 'X' })).body; await ana.post(`/api/invites/${c.inviteCode}`);
  const sc = (await dm.post(`/api/campaigns/${c.id}/scenes`, { name: 'Uno' })).body, C = `/api/scenes/${sc.id}/combat`, add = async (b) => (await dm.post(`/api/scenes/${sc.id}/tokens`, b)).body, pc = (await ana.post(`/api/campaigns/${c.id}/characters`, { name: 'Lía' })).body;
  const lia = await add({ characterId: pc.id }), gob = await add({ kind: 'enemy', name: 'Goblin' }), esp = await add({ kind: 'enemy', name: 'ESPIA', hidden: true }); await dm.post(C); await dm.patch(C, { roll: true });
  for (const [x, init] of [[lia, 30], [gob, 20], [esp, 10]]) await dm.patch(C, { set: { id: x.id, init } });
  const A = await s.socket(ana, c.id), D = await s.socket(dm, c.id), wait = () => new Promise((r) => setTimeout(r, 60)), see = async (u) => { const x = await s.socket(u, c.id), st = (await x.next('state')).scene.combat; x.ws.close(); return st; }; await A.next('state'); await D.next('state');
  // Turno de Ana: apunta y lo ven todos; a quien no ve no puede apuntar
  A.send({ t: 'target', ids: [gob.id, esp.id, 'nada'] }); await wait(); assert.deepEqual((await see(dm)).aim, [gob.id]); assert.deepEqual((await see(ana)).aim, [gob.id]); A.send({ t: 'target', ids: 'mal' }); A.send({ t: 'target', ids: [] }); await wait(); assert.equal((await see(dm)).aim, undefined);
  D.send({ t: 'target', ids: [esp.id, gob.id] }); await wait(); assert.deepEqual((await see(dm)).aim, [esp.id, gob.id]); assert.deepEqual((await see(ana)).aim, [gob.id], 'el oculto no se nombra');
  // Termina su turno una sola vez, y el objetivo se olvida
  const end = (u, x) => u.post(`${C}/end-turn`, { turn: x.id }); assert.equal((await end(out, lia)).status, 404); assert.equal((await end(ana, lia)).status, 200); assert.equal((await end(ana, lia)).status, 403); assert.equal((await end(dm, lia)).status, 409); assert.deepEqual([(await see(dm)).current, (await see(dm)).aim], [gob.id, undefined]);
  A.send({ t: 'target', ids: [gob.id] }); await wait(); assert.equal((await see(dm)).aim, undefined, 'fuera de su turno no apunta'); assert.equal((await end(ana, gob)).status, 403); assert.equal((await end(dm, gob)).status, 200);
  // Turno de un oculto: ni quién es, ni a quién apunta
  D.send({ t: 'target', ids: [lia.id] }); await wait(); assert.deepEqual((await see(dm)).aim, [lia.id]); const a = await see(ana); assert.deepEqual([a.current, a.aim], [null, undefined]); assert.ok(!JSON.stringify(A.seen).includes(esp.id));
  // En el modo de siempre, el turno lo pasa el DM
  await dm.patch(`/api/campaigns/${c.id}`, { easy: false }); await dm.delete(C); await dm.post(C); await dm.patch(C, { set: { id: lia.id, init: 40 } }); assert.equal((await end(ana, lia)).status, 403);
});
