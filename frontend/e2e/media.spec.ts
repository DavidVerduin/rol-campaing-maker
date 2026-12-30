import { expect, test } from '@playwright/test';
import { call, newUser, shot } from './helpers';
import { map, wav } from './fixtures';

test('subir imágenes y música, ver el espacio y poner portada', async ({ browser }, info) => {
  const dm = await newUser(browser, info, 'Marta'); const p = dm.page;
  const c = await call(dm.api, 'POST', '/campaigns', { name: 'La mina perdida' });
  await p.goto(`/campana/${c.id}`);
  await p.getByRole('tab', { name: 'Medios' }).click();
  await p.locator('input[type=file]').first().setInputFiles({ name: 'cripta.png', mimeType: 'image/png', buffer: await map(p, 1400, 900) });
  await expect(p.getByText('cripta')).toBeVisible();
  await p.locator('input[type=file]').last().setInputFiles({ name: 'taberna.wav', mimeType: 'audio/wav', buffer: wav(1) });
  await expect(p.getByText('taberna')).toBeVisible();
  await p.locator('input[type=file]').first().setInputFiles({ name: 'falsa.png', mimeType: 'image/png', buffer: Buffer.from('no soy una imagen') });
  await expect(p.getByText('Formato no admitido')).toBeVisible();
  await shot(p, info, '20-medios');
  await p.getByRole('tab', { name: 'Ajustes' }).click();
  await p.getByRole('button', { name: 'Elegir imagen' }).click();
  await shot(p, info, '21-elegir');
  await p.getByRole('button', { name: 'Elegir cripta' }).click();
  await expect(p.getByRole('button', { name: 'Quitar' })).toBeVisible();
  await p.goto('/'); await expect(p.locator('.cover')).toHaveAttribute('style', /media/);
  await shot(p, info, '22-portada');
  expect(dm.errors).toEqual([]);
});

test('con la cuota llena, borrar deja seguir subiendo y los dos contadores van a la par', async ({ browser, playwright }, info) => {
  const { page: p, api, username, errors } = await newUser(browser, info, 'Luis');
  const admin = await playwright.request.newContext({ baseURL: info.project.use.baseURL }); expect((await admin.post('/api/auth/login', { data: { username: 'admin', password: 'admin-pass-1' } })).ok()).toBe(true);
  const me = (await call(admin, 'GET', '/admin')).users.find((u: any) => u.username === username); await call(admin, 'PATCH', `/admin/users/${me.id}`, { quotaMb: 1 }); await admin.dispose();
  const song = (n: string, s: number) => ({ name: `${n}.wav`, mimeType: 'audio/wav', buffer: wav(s) }), image = async (n: string) => ({ name: `${n}.png`, mimeType: 'image/png', buffer: Buffer.concat([await map(p, 120, 90), Buffer.alloc(330_000)]) }); // 16 KB por segundo de audio
  await p.goto('/cuenta'); const files = p.locator('input[type=file]'), used = p.locator('.quota .between > span:first-child'); p.on('dialog', (d) => d.accept());
  const same = async (t: RegExp) => { await expect(used.first()).toHaveText(t); await expect(used.last()).toHaveText(t); };
  await files.last().setInputFiles(song('taberna', 50)); await expect(p.getByText('taberna', { exact: true })).toBeVisible(); await same(/^0,8 de 1 MB/);
  // No cabe: lo dice y explica qué hacer
  await files.first().setInputFiles(await image('cripta')); await expect(p.getByText(/No cabe: te quedan 0,2 MB\. Borra algo en «Mi cuenta»/)).toBeVisible(); await shot(p, info, '23-lleno');
  // Al borrar música cabe la imagen, y al borrar la imagen cabe la música
  await p.getByRole('button', { name: 'Borrar taberna' }).click(); await same(/^0 de 1 MB/); await files.first().setInputFiles(await image('cripta')); await expect(p.getByText('cripta', { exact: true })).toBeVisible(); await same(/^0,[3-5] de 1 MB/);
  await files.last().setInputFiles(song('batalla', 50)); await expect(p.getByText(/No cabe/).last()).toBeVisible(); await p.getByRole('button', { name: 'Borrar cripta' }).click(); await same(/^0 de 1 MB/);
  await files.last().setInputFiles(song('batalla', 50)); await expect(p.getByText('batalla', { exact: true })).toBeVisible(); await same(/^0,8 de 1 MB/);
  expect((await call(api, 'GET', '/assets')).items).toHaveLength(1); expect(errors).toEqual([]);
});
