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
