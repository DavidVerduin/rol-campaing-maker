import assert from 'node:assert/strict';
import test from 'node:test';
import { parseDesign, playerDesign } from '../src/design.js';
import { start } from './helpers.js';

const base = (over = {}) => ({ cell: 70, cols: 10, rows: 6, cells: 's'.repeat(60), edges: {}, lines: [], objects: [], labels: [], ...over });

test('rechaza mapas mal formados', () => {
  assert.equal(parseDesign(null), null);
  for (const b of [{ cells: 's' }, { cells: 'Z'.repeat(60) }, { cells: '?'.repeat(60) }, { cols: 101 }, { edges: { 'h:1': 'wall' } }, { edges: { 'h:11:0': 'wall' } }, { edges: { 'h:1:1': 'x' } }, { lines: [[1, 2, 3]] }, { objects: [{ t: 'nave', x: 1, y: 1 }] }, { objects: [{ t: 'mesa', x: 500, y: 1 }] }, { labels: [{ text: '', x: 1, y: 1 }] }, { style: 'x' }, { cell: 1 }])
    assert.throws(() => parseDesign(base(b)), { status: 400 }, JSON.stringify(b));
  assert.equal(parseDesign(base({ objects: [{ t: 'mesa', x: 1, y: 1, r: -90 }] })).objects[0].r, 270);
});

test('el jugador no recibe secretos ni lo que tapa la niebla', () => {
  const d = parseDesign(base({ edges: { 'v:3:0': 'secret', 'v:8:0': 'door' }, objects: [{ t: 'trampa', x: 1.5, y: 1.5, gm: true }, { t: 'mesa', x: 1.5, y: 1.5 }, { t: 'cofre', x: 8.5, y: 4.5 }], labels: [{ text: 'Cripta', x: 1, y: 1 }] }));
  const open = playerDesign(d, { on: false, ops: [] }); assert.equal(open.edges['v:3:0'], 'wall'); assert.deepEqual(open.objects.map((o) => o.t), ['mesa', 'cofre']);
  const f = playerDesign(d, { on: true, ops: [{ t: 'rect', x: 0, y: 0, w: 140, h: 140, show: true }] });
  assert.deepEqual(f.objects.map((o) => o.t), ['mesa']); assert.equal(f.edges['v:8:0'], undefined); assert.equal(f.edges['v:3:0'], 'wall');
  assert.equal(f.cells.slice(0, 10), 'sss???????'); assert.equal(f.cells.slice(50), '?'.repeat(10));
  const none = playerDesign(d, { on: true, ops: [] }); assert.equal(none.cells, '?'.repeat(60)); assert.equal(none.labels.length, 0);
  const brush = playerDesign(d, { on: true, ops: [{ t: 'brush', p: [35, 35, 665, 35], r: 20, show: true }] }); assert.equal(brush.cells.slice(0, 20), 's'.repeat(20)); assert.equal(brush.cells.slice(20, 30), '?'.repeat(10));
});

test('guardar, repartir, duplicar y copiar un mapa dibujado', async (t) => {
  const s = await start(t), dm = await s.user('dmaster'), ana = await s.user('ana');
  const c = (await dm.post('/api/campaigns', { name: 'X' })).body; await ana.post(`/api/invites/${c.inviteCode}`);
  const sc = (await dm.post(`/api/campaigns/${c.id}/scenes`, { name: 'Uno' })).body, U = `/api/scenes/${sc.id}/design`;
  const A = await s.socket(ana, c.id); assert.equal((await A.next('state')).scene.design, null);
  assert.equal((await ana.put(U, { design: base() })).status, 403); assert.equal((await dm.put(U, { design: base({ cells: 'x' }) })).status, 400);
  assert.equal((await dm.put(U, { design: base({ edges: { 'v:3:0': 'secret' }, objects: [{ t: 'trampa', x: 1, y: 1, gm: true }] }) })).status, 200);
  let m = await A.next('scene'); assert.equal(m.scene.width, 700); assert.equal(m.scene.height, 420); assert.ok(!JSON.stringify(m).match(/secret|trampa/));
  // Un cambio ajeno al mapa no lo reenvía
  await dm.post(`/api/scenes/${sc.id}/tokens`, { kind: 'npc', name: 'Sil', x: 10, y: 10 }); m = await A.next('scene'); assert.equal(m.scene.tokens.length, 1); assert.ok(!('design' in m.scene));
  assert.equal((await dm.post(`/api/scenes/${sc.id}/duplicate`)).body.design.edges['v:3:0'], 'secret');
  const tar = (await dm.get(`/api/campaigns/${c.id}/export`)).buf, n = (await dm.post('/api/campaigns/import', tar)).body;
  const l = (await dm.get(`/api/campaigns/${n.id}/scenes`)).body.scenes; assert.equal(l[0].design.objects[0].t, 'trampa');
  await dm.put(U, { design: null }); assert.equal((await A.next('scene')).scene.design, null);
});
