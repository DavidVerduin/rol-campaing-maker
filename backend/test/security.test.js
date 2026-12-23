import assert from 'node:assert/strict';
import test from 'node:test';
import { start } from './helpers.js';

const login = (c, username, password, ip) => c.post('/api/auth/login', { username, password }, ip ? { 'x-forwarded-for': ip } : {});

test('muchas peticiones a la vez no se saltan el límite de intentos', async (t) => {
  const s = await start(t); await s.user('marta');
  const r = await Promise.all(Array.from({ length: 30 }, () => login(s.client(), 'marta', 'mala')));
  assert.equal(r.filter((x) => x.status === 401).length, 8); assert.equal(r.filter((x) => x.status === 429).length, 22);
});

test('fallar desde otra dirección no deja fuera al dueño de la cuenta', async (t) => {
  const s = await start(t, { TRUST_PROXY: '1' }); await s.user('marta');
  for (let i = 0; i < 9; i++) await login(s.client(), 'marta', 'mala', '10.0.0.9');
  assert.equal((await login(s.client(), 'marta', 'password-1', '10.0.0.9')).status, 429);
  assert.equal((await login(s.client(), 'marta', 'password-1', '10.0.0.7')).status, 200);
});

test('sin espacio en el servidor no se aceptan subidas', async (t) => {
  const s = await start(t, { MIN_FREE_DISK_MB: '999999999' }); const u = await s.user('marta');
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(50)]);
  assert.equal((await u.req('POST', '/api/assets?kind=image&name=x', png)).status, 507);
});

test('un jugador expulsado no vuelve con el enlace anterior', async (t) => {
  const s = await start(t); const dm = await s.user('dmaster'), ana = await s.user('ana'), luis = await s.user('luis');
  const c = (await dm.post('/api/campaigns', { name: 'X' })).body; for (const u of [ana, luis]) await u.post(`/api/invites/${c.inviteCode}`);
  await dm.delete(`/api/campaigns/${c.id}/members/${ana.user.id}`);
  assert.equal((await ana.post(`/api/invites/${c.inviteCode}`)).status, 404); assert.equal((await ana.get(`/api/campaigns/${c.id}`)).status, 404);
  const now = (await dm.get(`/api/campaigns/${c.id}`)).body.inviteCode; assert.notEqual(now, c.inviteCode);
  await luis.delete(`/api/campaigns/${c.id}/members/${luis.user.id}`); assert.equal((await dm.get(`/api/campaigns/${c.id}`)).body.inviteCode, now); // irse no cambia el enlace
});

test('con HTTPS se exige HTTPS', async (t) => {
  const s = await start(t, { COOKIE_SECURE: '1' }); assert.match((await s.client().get('/api/health')).headers.get('strict-transport-security'), /max-age/);
  const n = await start(t); assert.equal((await n.client().get('/api/health')).headers.get('strict-transport-security'), null);
});
