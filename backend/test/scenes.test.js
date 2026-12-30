import assert from 'node:assert/strict';
import test from 'node:test';
import { start } from './helpers.js';

async function setup(t) {
  const s = await start(t); const dm = await s.user('dmaster'), ana = await s.user('ana');
  const c = (await dm.post('/api/campaigns', { name: 'X', easy: false })).body;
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

test('diálogo: participantes, quién habla y lo oculto, solo para el DM', async (t) => {
  const { s, dm, ana, c } = await setup(t), add = (id, b) => dm.post(`/api/scenes/${id}/tokens`, b), mk = async (b) => (await dm.post(`/api/campaigns/${c.id}/characters`, b)).body;
  const d = (await dm.post(`/api/campaigns/${c.id}/scenes`, { name: 'Charla', kind: 'talk' })).body; assert.equal(d.kind, 'talk'); assert.equal(d.speakerId, null);
  assert.equal((await dm.post(`/api/campaigns/${c.id}/scenes`, { name: 'X', kind: 'otro' })).status, 400);
  const npc = await mk({ kind: 'npc', name: 'Posadera', portraitId: 'ico:bardo' }), spy = await mk({ kind: 'npc', name: 'Espía', portraitId: 'ico:picaro' }), a = (await add(d.id, { characterId: npc.id })).body, h = (await add(d.id, { characterId: spy.id, hidden: true })).body;
  assert.match((await add(d.id, { characterId: npc.id })).body.error, /ya está en la conversación/);
  // La ficha sigue a la hoja: nombre e imagen
  await dm.patch(`/api/characters/${npc.id}`, { name: 'Toblen', portraitId: 'ico:guardia' }); const v = (await dm.get(`/api/scenes/${d.id}`)).body.tokens.find((x) => x.id === a.id); assert.deepEqual([v.name, v.imageId, v.detailId], ['Toblen', 'ico:guardia', 'det:guardia']);
  await dm.put(`/api/campaigns/${c.id}/active-scene`, { id: d.id }); const A = await s.socket(ana, c.id), st = await A.next('state'); assert.deepEqual(st.scene.tokens.map((x) => x.name), ['Toblen']); assert.doesNotMatch(JSON.stringify(st), /Espía|picaro/); assert.ok(!JSON.stringify(st).includes(h.id));
  const speak = (speakerId) => dm.patch(`/api/scenes/${d.id}`, { speakerId });
  assert.equal((await speak(a.id)).body.speakerId, a.id); assert.equal((await A.next('scene')).scene.speakerId, a.id); await speak(h.id); assert.equal((await A.next('scene')).scene.speakerId, null); // no se delata al oculto
  assert.equal((await ana.patch(`/api/scenes/${d.id}`, { speakerId: a.id })).status, 403); assert.equal((await speak('nadie')).status, 400); assert.equal((await dm.patch(`/api/scenes/${d.id}`, { name: 'Charla 2' })).body.speakerId, h.id); assert.equal((await speak(null)).body.speakerId, null);
  // No hay mapa ni combate
  assert.equal((await dm.post(`/api/scenes/${d.id}/combat`)).status, 400); assert.equal((await dm.patch(`/api/scenes/${d.id}/fog`, { on: true })).status, 400); assert.equal((await dm.put(`/api/scenes/${d.id}/design`, { design: null })).status, 400);
  // Duplicar conserva a los participantes y calla a todos; sacar a alguien no borra su hoja
  await speak(a.id); const k = (await dm.post(`/api/scenes/${d.id}/duplicate`)).body; assert.equal(k.kind, 'talk'); assert.equal(k.speakerId, null); assert.equal(k.tokens.length, 2);
  await dm.delete(`/api/tokens/${a.id}`); assert.ok((await dm.get(`/api/campaigns/${c.id}/characters`)).body.some((x) => x.id === npc.id));
  for (let i = 0; i < 11; i++) await add(d.id, { kind: 'npc', name: `N${i}` }); assert.match((await add(d.id, { kind: 'npc', name: 'Z' })).body.error, /Máximo 12/);
});
