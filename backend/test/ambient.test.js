import assert from 'node:assert/strict';
import test from 'node:test';
import { start } from './helpers.js';

const cone = { t: 'area', shape: 'cone', x: 100, y: 100, a: 0.5, n: 3 };
async function mesa(t) {
  const s = await start(t), dm = await s.user('dmaster'), ana = await s.user('ana'), leo = await s.user('leo');
  const c = (await dm.post('/api/campaigns', { name: 'X' })).body; for (const u of [ana, leo]) await u.post(`/api/invites/${c.inviteCode}`);
  const one = (await dm.post(`/api/campaigns/${c.id}/scenes`, { name: 'Uno' })).body, two = (await dm.post(`/api/campaigns/${c.id}/scenes`, { name: 'Dos' })).body;
  await dm.put(`/api/campaigns/${c.id}/active-scene`, { id: one.id });
  return { s, dm, ana, leo, c, one, two };
}

test('la paleta y el fondo los elige el DM, los reciben todos y viajan en la copia', async (t) => {
  const { s, dm, ana, leo, c } = await mesa(t), U = `/api/campaigns/${c.id}`; assert.equal(c.theme, 'tapete');
  const A = await s.socket(ana, c.id); assert.equal((await A.next('state')).campaign.theme, 'tapete');
  assert.equal((await ana.patch(U, { theme: 'cripta' })).status, 403); assert.equal((await dm.patch(U, { theme: 'x' })).status, 400);
  assert.equal((await dm.patch(U, { theme: 'cripta' })).body.theme, 'cripta'); assert.equal((await A.next('theme')).theme, 'cripta');
  assert.equal(c.backdrop, 'liso'); assert.equal((await ana.patch(U, { backdrop: 'runas' })).status, 403); assert.equal((await dm.patch(U, { backdrop: 'x' })).status, 400);
  assert.equal((await dm.patch(U, { backdrop: 'runas' })).body.theme, 'cripta'); const m = await A.next('theme'); assert.deepEqual([m.theme, m.backdrop], ['cripta', 'runas']);
  await dm.patch(U, { name: 'Y' }); assert.equal((await ana.get(U)).body.theme, 'cripta'); assert.equal((await ana.get(U)).body.backdrop, 'runas');
  const r = await leo.req('POST', '/api/campaigns/import', (await dm.get(`${U}/export`)).buf), k = (await leo.get(`/api/campaigns/${r.body.id}`)).body; assert.deepEqual([k.theme, k.backdrop], ['cripta', 'runas']);
});

test('plantillas de área: una por persona, solo en el escenario que se ve', async (t) => {
  const { s, dm, ana, leo, c, one, two } = await mesa(t), A = await s.socket(ana, c.id), D = await s.socket(dm, c.id), L = await s.socket(leo, c.id);
  for (const x of [A, D, L]) assert.deepEqual((await x.next('state')).areas, []);
  A.send(cone); for (const x of [A, D, L]) { const [a] = (await x.next('areas')).areas; assert.equal(a.by, ana.user.id); assert.equal(a.shape, 'cone'); assert.equal(a.dm, false); }
  A.send({ ...cone, shape: 'sphere', n: 999 }); const [b, ...rest] = (await L.next('areas')).areas; assert.equal(rest.length, 0); assert.equal(b.shape, 'sphere'); assert.equal(b.n, 60);
  for (const bad of [{ shape: 'x' }, { x: null }, { n: 'a' }, { a: undefined }]) A.send({ ...cone, ...bad }); await assert.rejects(L.next('areas', undefined, 200));
  // Quien entra tarde la ve; otro jugador no puede quitarla
  const L2 = await s.socket(leo, c.id); assert.equal((await L2.next('state')).areas.length, 1); L.send({ t: 'area', off: 'all' }); await assert.rejects(L.next('areas', undefined, 200));
  // Lo que el DM prepara en otro escenario no llega a los jugadores
  D.seen.length = 0; D.send({ t: 'view', id: two.id }); assert.deepEqual((await D.next('areas')).areas, []); D.send(cone); assert.equal((await D.next('areas')).areas.length, 1); await assert.rejects(L.next('areas', undefined, 200));
  await dm.put(`/api/campaigns/${c.id}/active-scene`, { id: two.id }); assert.equal((await L.next('areas')).areas[0].dm, true);
  await dm.put(`/api/campaigns/${c.id}/active-scene`, { id: one.id }); assert.equal((await L.next('areas')).areas[0].by, ana.user.id);
  D.send({ t: 'view', id: one.id }); await D.next('areas'); D.send({ t: 'area', off: 'all' }); assert.deepEqual((await L.next('areas')).areas, []);
  // Al expulsar a alguien desaparece la suya
  A.send(cone); assert.equal((await L.next('areas')).areas.length, 1); await dm.delete(`/api/campaigns/${c.id}/members/${ana.user.id}`); assert.deepEqual((await L.next('areas')).areas, []);
});

test('los efectos de sonido solo los lanza el DM', async (t) => {
  const { s, dm, ana, c } = await mesa(t), A = await s.socket(ana, c.id), D = await s.socket(dm, c.id); await A.next('state'); await D.next('state');
  A.send({ t: 'effect', id: 'trueno' }); D.send({ t: 'effect', id: 'nada' }); await assert.rejects(D.next('effect', undefined, 200));
  D.send({ t: 'effect', id: 'trueno' }); assert.equal((await A.next('effect')).id, 'trueno'); await D.next('effect');
});
