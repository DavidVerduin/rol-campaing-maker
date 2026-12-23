import assert from 'node:assert/strict';
import test from 'node:test';
import { start } from './helpers.js';

test('iniciativa, turnos y rondas sin revelar a los ocultos', async (t) => {
  const s = await start(t); const dm = await s.user('dmaster'), ana = await s.user('ana');
  const c = (await dm.post('/api/campaigns', { name: 'X' })).body; await ana.post(`/api/invites/${c.inviteCode}`);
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
