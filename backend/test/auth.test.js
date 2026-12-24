import assert from 'node:assert/strict';
import test from 'node:test';
import { start } from './helpers.js';

test('registro, sesión y cierre; la contraseña no se guarda en claro', async (t) => {
  const s = await start(t);
  const a = await s.user('Ana.99', { displayName: 'Ana' });
  assert.equal(a.user.username, 'ana.99');
  assert.equal((await a.get('/api/auth/session')).body.user.displayName, 'Ana');
  const row = s.db.get("SELECT * FROM users WHERE username='ana.99'");
  assert.match(row.password_hash, /^scrypt\$/);
  assert.ok(!JSON.stringify(s.db.all('SELECT * FROM sessions')).includes(a.cookie.split('=')[1]));
  await a.post('/api/auth/logout');
  assert.equal((await a.get('/api/auth/session')).body.user, null);
});

test('valida usuario, contraseña y duplicados', async (t) => {
  const s = await start(t);
  await s.user('ana');
  const c = s.client();
  const reg = (b) => c.post('/api/auth/register', b).then((r) => r.status);
  assert.equal(await reg({ username: 'ANA', password: 'password-1' }), 409);
  assert.equal(await reg({ username: 'a b', password: 'password-1' }), 400);
  assert.equal(await reg({ username: 'beto', password: 'corta' }), 400);
});

test('bloquea tras varios intentos fallidos de login', async (t) => {
  const s = await start(t, { LOGIN_MAX_ATTEMPTS: '3' });
  await s.user('ana');
  const c = s.client();
  for (let i = 0; i < 3; i++) assert.equal((await c.post('/api/auth/login', { username: 'ana', password: 'mala' })).status, 401);
  assert.equal((await c.post('/api/auth/login', { username: 'ana', password: 'password-1' })).status, 429);
});

test('cambiar la contraseña exige la actual y cierra las demás sesiones', async (t) => {
  const s = await start(t);
  const a = await s.user('ana');
  const other = s.client();
  await other.post('/api/auth/login', { username: 'ana', password: 'password-1' });
  assert.equal((await a.patch('/api/auth/me', { password: 'nueva-pass-1', currentPassword: 'x' })).status, 403);
  assert.equal((await a.patch('/api/auth/me', { password: 'nueva-pass-1', currentPassword: 'password-1' })).status, 200);
  assert.ok((await a.get('/api/auth/session')).body.user);
  assert.equal((await other.get('/api/auth/session')).body.user, null);
});

test('rechaza escrituras desde otro origen', async (t) => {
  const s = await start(t);
  const r = await s.client().post('/api/auth/login', { username: 'admin', password: 'admin-pass-1' }, { origin: 'https://malo.example' });
  assert.equal(r.status, 403);
});

test('administración: solo admin; desactiva, cambia cuota y cierra el registro', async (t) => {
  const s = await start(t);
  const a = await s.user('ana');
  assert.equal((await a.get('/api/admin')).status, 403);
  assert.equal((await s.client().get('/api/admin')).status, 401);
  const adm = await s.admin();
  assert.equal((await adm.get('/api/admin')).body.users.length, 2);
  assert.equal((await adm.patch(`/api/admin/users/${a.user.id}`, { quotaMb: 50 })).body.quotaMb, 50);
  await adm.patch(`/api/admin/users/${a.user.id}`, { disabled: true });
  assert.equal((await a.get('/api/auth/session')).body.user, null);
  assert.equal((await a.post('/api/auth/login', { username: 'ana', password: 'password-1' })).status, 403);
  await adm.patch('/api/admin/settings', { registrationOpen: false });
  assert.equal((await s.client().post('/api/auth/register', { username: 'beto', password: 'password-1' })).status, 403);
});

test('los tutoriales vistos se guardan en la cuenta', async (t) => {
  const s = await start(t), a = await s.user('ana'); assert.deepEqual(a.user.tours, []);
  assert.deepEqual((await a.patch('/api/auth/me', { tours: ['inicio', 'inicio', 'mapa'] })).body.user.tours, ['inicio', 'mapa']);
  for (const tours of [['otro'], 'inicio', [null]]) assert.equal((await a.patch('/api/auth/me', { tours })).status, 400);
  const b = s.client(); await b.post('/api/auth/login', { username: 'ana', password: 'password-1' }); assert.deepEqual((await b.get('/api/auth/session')).body.user.tours, ['inicio', 'mapa']);
});
