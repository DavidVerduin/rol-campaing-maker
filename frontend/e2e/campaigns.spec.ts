import { expect, test } from '@playwright/test';
import { newUser, shot, uniq } from './helpers';

test('crear campaña e invitar a un jugador nuevo', async ({ browser, page }, info) => {
  const dm = await newUser(browser, info, 'Marta');
  await dm.page.goto('/');
  await dm.page.getByRole('button', { name: 'Nueva campaña' }).click();
  await dm.page.getByLabel('Nombre').fill('La mina perdida');
  await shot(dm.page, info, '10-nueva-campana');
  await dm.page.getByRole('button', { name: 'Crear campaña' }).click();
  await dm.page.getByRole('tab', { name: 'Jugadores' }).click();
  const link = await dm.page.getByLabel('Enlace de invitación').inputValue();
  // El invitado no tiene cuenta: la crea y acaba en la campaña.
  await page.goto(new URL(link).pathname);
  await page.getByLabel('Usuario').fill(uniq('luis'));
  await page.getByLabel('Contraseña').fill('password-1');
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
  await page.getByRole('button', { name: 'Unirme a la campaña' }).click();
  await page.getByRole('tab', { name: 'Jugadores' }).click();
  await expect(page.getByText('Dungeon Master')).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Ajustes' })).toHaveCount(0);
  await dm.page.reload();
  await dm.page.getByRole('tab', { name: 'Jugadores' }).click();
  await expect(dm.page.getByRole('button', { name: 'Expulsar' })).toBeVisible();
  await shot(dm.page, info, '11-jugadores');
  await dm.page.goto('/');
  await shot(dm.page, info, '12-campanas');
  expect(dm.errors).toEqual([]);
});
