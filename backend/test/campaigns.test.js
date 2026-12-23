import assert from 'node:assert/strict';
import test from 'node:test';
import { start } from './helpers.js';

async function setup(t) {
  const s = await start(t);
  const dm = await s.user('dmaster'), ana = await s.user('ana'), otro = await s.user('otro');
  const c = (await dm.post('/api/campaigns', { name: 'La mina perdida' })).body;
  return { s, dm, ana, otro, c };
}

test('quien crea la campaña es su DM; la invitación añade jugadores', async (t) => {
  const { dm, ana, otro, c } = await setup(t);
  assert.equal(c.isDM, true);
  assert.equal((await ana.get(`/api/invites/${c.inviteCode}`)).body.name, 'La mina perdida');
  assert.equal((await ana.post(`/api/invites/${c.inviteCode}`)).body.id, c.id);
  const seen = (await ana.get(`/api/campaigns/${c.id}`)).body;
  assert.equal(seen.isDM, false);
  assert.equal(seen.inviteCode, undefined);
  assert.equal(seen.members.length, 1);
  assert.equal((await otro.get(`/api/campaigns/${c.id}`)).status, 404);
  assert.deepEqual((await otro.get('/api/campaigns')).body, []);
  assert.equal((await dm.get('/api/campaigns')).body[0].players, 1);
});

test('un jugador no edita, borra, regenera ni expulsa; puede abandonar', async (t) => {
  const { dm, ana, otro, c } = await setup(t);
  await ana.post(`/api/invites/${c.inviteCode}`); await otro.post(`/api/invites/${c.inviteCode}`);
  assert.equal((await ana.patch(`/api/campaigns/${c.id}`, { name: 'x' })).status, 403);
  assert.equal((await ana.delete(`/api/campaigns/${c.id}`)).status, 403);
  assert.equal((await ana.post(`/api/campaigns/${c.id}/invite`)).status, 403);
  assert.equal((await ana.delete(`/api/campaigns/${c.id}/members/${otro.user.id}`)).status, 403);
  assert.equal((await ana.delete(`/api/campaigns/${c.id}/members/${ana.user.id}`)).status, 200);
  assert.equal((await ana.get(`/api/campaigns/${c.id}`)).status, 404);
  assert.equal((await dm.delete(`/api/campaigns/${c.id}/members/${otro.user.id}`)).status, 200);
});

test('regenerar la invitación invalida la anterior; permite registrarse con el registro cerrado', async (t) => {
  const { s, dm, ana, c } = await setup(t);
  const { inviteCode } = (await dm.post(`/api/campaigns/${c.id}/invite`)).body;
  assert.equal((await ana.post(`/api/invites/${c.inviteCode}`)).status, 404);
  await (await s.admin()).patch('/api/admin/settings', { registrationOpen: false });
  await assert.rejects(s.user('nuevo'));
  await s.user('nuevo', { invite: inviteCode });
});
