import assert from 'node:assert/strict';
import test from 'node:test';
import { parseDesign } from '../src/design.js';
import { blockers, clearLine } from '../src/vision.js';
import { start } from './helpers.js';

const design = (door = 'door') => { let cells = ''; for (let y = 0; y < 6; y++) for (let x = 0; x < 20; x++) cells += y > 0 && y < 5 && x > 0 && x < 19 ? 's' : '.'; const edges = Object.fromEntries([1, 2, 3, 4].map((y) => [`v:10:${y}`, 'wall'])); edges['v:10:2'] = door; return { cell: 70, cols: 20, rows: 6, cells, edges }; };
const at = (x, y) => ({ x: (x + 0.5) * 70, y: (y + 0.5) * 70 });

test('muros y puertas cerradas tapan; puertas abiertas y ventanas no', () => {
  const see = (door, a, b) => { const p = at(...a), q = at(...b); return clearLine(blockers(parseDesign(design(door))), p.x, p.y, q.x, q.y); };
  assert.equal(see('door', [5, 2], [15, 2]), false); assert.equal(see('secret', [5, 2], [15, 2]), false);
  for (const d of ['open', 'window', 'gap']) assert.equal(see(d, [5, 2], [15, 2]), true, d);
  assert.equal(see('open', [5, 2], [11, 4]), false); assert.equal(see('door', [5, 2], [9, 4]), true);
  assert.equal(blockers(null).length, 0);
});

test('el jugador solo recibe lo que ve su personaje', async (t) => {
  const s = await start(t), dm = await s.user('dmaster'), ana = await s.user('ana'), leo = await s.user('leo');
  const c = (await dm.post('/api/campaigns', { name: 'X', easy: false })).body; for (const u of [ana, leo]) await u.post(`/api/invites/${c.inviteCode}`);
  const sc = (await dm.post(`/api/campaigns/${c.id}/scenes`, { name: 'Uno', light: { on: true, dark: false } })).body, S = `/api/scenes/${sc.id}`;
  await dm.put(`${S}/design`, { design: design() });
  const hero = async (u, name, sheet = {}) => (await u.post(`/api/campaigns/${c.id}/characters`, { name, sheet })).body, add = async (b) => (await dm.post(`${S}/tokens`, b)).body;
  const lia = await add({ characterId: (await hero(ana, 'Lía')).id, ...at(5, 2) }), bor = await add({ characterId: (await hero(leo, 'Bor', { darkvision: 18 })).id, ...at(13, 2) });
  const orc = await add({ kind: 'enemy', name: 'ORCO', ...at(16, 2) });
  const A = await s.socket(ana, c.id), L = await s.socket(leo, c.id), names = (m) => m.scene.tokens.map((x) => x.name).sort().join();
  let a = await A.next('state'), l = await L.next('state'); assert.equal(names(a), 'Bor,Lía'); assert.deepEqual(a.scene.viewers, [lia.id]); assert.equal(names(l), 'Bor,Lía,ORCO'); assert.ok(!JSON.stringify(a).includes('ORCO'));
  const both = async (fn) => { await fn(); a = await A.next('scene'); l = await L.next('scene'); return [names(a), names(l)]; };
  // Abrir la puerta descubre al orco; a oscuras vuelve a desaparecer salvo para quien ve en la oscuridad
  assert.deepEqual(await both(() => dm.put(`${S}/design`, { design: design('open') })), ['Bor,Lía,ORCO', 'Bor,Lía,ORCO']);
  assert.deepEqual(await both(() => dm.patch(S, { light: { on: true, dark: true } })), ['Bor,Lía', 'Bor,Lía,ORCO']);
  // Una antorcha en su mano lo delata; la del jugador solo la enciende su dueño
  assert.deepEqual(await both(() => dm.patch(`/api/tokens/${orc.id}`, { light: 2 })), ['Bor,Lía,ORCO', 'Bor,Lía,ORCO']); await both(() => dm.patch(`/api/tokens/${orc.id}`, { light: 0 }));
  L.send({ t: 'torch', id: lia.id, on: true }); await assert.rejects(A.next('scene', undefined, 200)); await both(() => A.send({ t: 'torch', id: lia.id, on: true })); assert.equal(a.scene.tokens.find((x) => x.id === lia.id).light, 8);
  // El arrastre tampoco lo revela, ni el turno de combate
  const D = await s.socket(dm, c.id); await D.next('state'); D.send({ t: 'move', id: orc.id, ...at(17, 2), drag: true }); assert.equal((await L.next('drag')).id, orc.id); await assert.rejects(A.next('drag', undefined, 200));
  await both(() => dm.post(`${S}/combat`)); assert.equal(a.scene.combat.order.length, 2); assert.equal(l.scene.combat.order.length, 3);
  assert.equal((await dm.patch(`/api/tokens/${orc.id}`, { light: 99 })).status, 400); assert.equal(bor.dark ?? 0, 0);
});
