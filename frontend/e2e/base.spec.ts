import { expect, test } from '@playwright/test';
import { shot, uniq } from './helpers';

test('crear cuenta, salir y volver a entrar', async ({ page }, info) => {
  const u = uniq('ana');
  await page.goto('/');
  await expect(page).toHaveURL(/entrar/);
  await shot(page, info, '01-entrar');
  await page.getByRole('button', { name: 'Crear una cuenta nueva' }).click();
  await page.getByLabel('Usuario').fill(u);
  await page.getByLabel('Nombre que verán').fill('Ana');
  await page.getByLabel('Contraseña').fill('password-1');
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
  await expect(page.getByRole('heading', { name: 'Mis campañas' })).toBeVisible();
  await page.getByRole('button', { name: 'Ahora no' }).click();
  await shot(page, info, '02-inicio');
  await page.getByRole('link', { name: 'Ana' }).click();
  await shot(page, info, '03-cuenta');
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  await page.getByLabel('Usuario').fill(u);
  await page.getByLabel('Contraseña').fill('mala-mala');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('incorrectos');
  await page.getByLabel('Contraseña').fill('password-1');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Mis campañas' })).toBeVisible();
});

test('panel de administración', async ({ page }, info) => {
  await page.request.post('/api/auth/login', { data: { username: 'admin', password: 'admin-pass-1' } });
  await page.goto('/admin');
  await expect(page.getByRole('heading', { name: /Usuarios/ })).toBeVisible();
  await shot(page, info, '04-admin');
});
