import assert from 'node:assert/strict';
import test from 'node:test';
import { start } from './helpers.js';

async function setup(t) {
  const s = await start(t); const dm = await s.user('dmaster'), ana = await s.user('ana');
  const c = (await dm.post('/api/campaigns', { name: 'X' })).body;
  await ana.post(`/api/invites/${c.inviteCode}`);
  const sc = (await dm.post(`/api/campaigns/${c.id}/scenes`, { name: 'Taberna' })).body;
  return { s, dm, ana, c, sc };
}
const bar = { label: 'Vida', value: 7, max: 7, color: '#e0705c', visible: true };

test('crear, editar, duplicar con fichas, ordenar y borrar escenarios', async (t) => {
  const { dm, c, sc } = await setup(t);
  await dm.post(`/api/scenes/${sc.id}/tokens`, { kind: 'enemy', name: 'Goblin', bars: [bar], x: 99999, y: 10 });
  await dm.patch(`/api/scenes/${sc.id}`, { name: 'Cripta', notes: 'secreto', grid: { type: 'hex', size: 60 } });
  const d = (await dm.post(`/api/scenes/${sc.id}/duplicate`)).body;
  assert.equal(d.name, 'Cripta (copia)');
  assert.equal(d.grid.type, 'hex'); assert.equal(d.grid.snap, true);
  assert.equal(d.tokens[0].bars[0].value, 7);
  assert.equal(d.tokens[0].x, d.width); // la posición se limita al escenario
  await dm.put(`/api/campaigns/${c.id}/scenes/order`, { ids: [d.id, sc.id] });
  let l = (await dm.get(`/api/campaigns/${c.id}/scenes`)).body;
  assert.deepEqual(l.scenes.map((x) => x.id), [d.id, sc.id]);
  assert.equal(l.activeId, sc.id);
  await dm.delete(`/api/scenes/${sc.id}`);
  l = (await dm.get(`/api/campaigns/${c.id}/scenes`)).body;
  assert.equal(l.scenes.length, 1); assert.equal(l.activeId, null);
});

test('valida cuadrícula, contadores e imágenes ajenas', async (t) => {
  const { dm, sc } = await setup(t);
  const bad = async (b) => assert.equal((await dm.patch(`/api/scenes/${sc.id}`, b)).status, 400);
  await bad({ grid: { type: 'triangulo' } }); await bad({ grid: { color: 'red;x' } }); await bad({ grid: { size: 1 } }); await bad({ mapId: 'nope' });
  assert.equal((await dm.post(`/api/scenes/${sc.id}/tokens`, { kind: 'pc', name: 'A', bars: Array(6).fill(bar) })).status, 400);
});

test('un jugador no accede a la gestión de escenarios ni fichas', async (t) => {
  const { dm, ana, c, sc } = await setup(t);
  const tk = (await dm.post(`/api/scenes/${sc.id}/tokens`, { kind: 'pc', name: 'A' })).body;
  for (const [m, u] of [['get', `/api/campaigns/${c.id}/scenes`], ['get', `/api/scenes/${sc.id}`], ['patch', `/api/scenes/${sc.id}`], ['delete', `/api/scenes/${sc.id}`], ['delete', `/api/tokens/${tk.id}`], ['put', `/api/campaigns/${c.id}/active-scene`]])
    assert.equal((await ana[m](u, m === 'get' ? undefined : {})).status, 403, `${m} ${u}`);
});
