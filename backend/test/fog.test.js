import assert from 'node:assert/strict';
import test from 'node:test';
import { clear, parseOp } from '../src/fog.js';
import { start } from './helpers.js';

test('manda el último trazo que cubre el punto', () => {
  const f = { on: true, ops: [parseOp({ t: 'rect', x: 0, y: 0, w: 100, h: 100 }), parseOp({ t: 'brush', p: [50, 50, 90, 50], r: 10, show: false })] };
  assert.equal(clear(f, 10, 10), true); assert.equal(clear(f, 70, 55), false); assert.equal(clear(f, 70, 65), true); assert.equal(clear(f, 200, 200), false); assert.equal(clear({ on: false, ops: [] }, 200, 200), true);
  for (const o of [null, {}, { t: 'rect', x: 0, y: 0, w: 0, h: 5 }, { t: 'brush', p: [1], r: 5 }, { t: 'brush', p: ['a', 1], r: 5 }, { t: 'brush', p: Array(802).fill(1), r: 5 }]) assert.throws(() => parseOp(o), { status: 400 });
});

test('lo que hay bajo la niebla no llega al jugador', async (t) => {
  const s = await start(t); const dm = await s.user('dmaster'), ana = await s.user('ana');
  const c = (await dm.post('/api/campaigns', { name: 'X' })).body; await ana.post(`/api/invites/${c.inviteCode}`);
  const sc = (await dm.post(`/api/campaigns/${c.id}/scenes`, { name: 'Uno' })).body, F = `/api/scenes/${sc.id}/fog`;
  const pc = (await ana.post(`/api/campaigns/${c.id}/characters`, { name: 'Lía' })).body;
  await dm.post(`/api/scenes/${sc.id}/tokens`, { characterId: pc.id, x: 100, y: 100 });
  const g = (await dm.post(`/api/scenes/${sc.id}/tokens`, { kind: 'enemy', name: 'GOBLIN', x: 500, y: 500 })).body;
  const A = await s.socket(ana, c.id), D = await s.socket(dm, c.id); assert.equal((await A.next('state')).scene.tokens.length, 2); await D.next('state');
  assert.equal((await ana.patch(F, { on: true })).status, 403);
  await dm.patch(F, { on: true }); let m = await A.next('scene'); assert.deepEqual(m.scene.tokens.map((x) => x.name), ['Lía']); assert.ok(!JSON.stringify(m).includes('GOBLIN'));
  // Arrastrar bajo la niebla no se filtra; al salir a lo descubierto, sí se ve
  await dm.patch(F, { add: { t: 'rect', x: 600, y: 0, w: 300, h: 900 } }); await A.next('scene');
  D.send({ t: 'move', id: g.id, x: 520, y: 500, drag: true }); D.send({ t: 'move', id: g.id, x: 700, y: 500, drag: true }); assert.equal((await A.next('drag')).x, 700);
  D.send({ t: 'move', id: g.id, x: 700, y: 500 }); m = await A.next('scene'); assert.equal(m.scene.tokens.length, 2);
  await dm.patch(F, { undo: true }); assert.equal((await A.next('scene')).scene.tokens.length, 1);
  await dm.patch(F, { reset: 'show' }); assert.equal((await A.next('scene')).scene.tokens.length, 2);
  await dm.patch(F, { reset: 'hide', on: false }); m = await A.next('scene'); assert.equal(m.scene.tokens.length, 2); assert.equal(m.scene.fog.on, false);
});
