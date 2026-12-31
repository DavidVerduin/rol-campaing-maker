import { expect, test } from '@playwright/test';
import { at, table } from './seed';
import { shot } from './helpers';

test('dados: ficha, bandeja, secreto, silencio y registro', async ({ browser }, info) => {
  const { dm, pl, c } = await table(browser, info); const D = dm.page, P = pl.page;
  await D.goto(`/mesa/${c.id}`); await P.goto(`/mesa/${c.id}`); await expect(P.locator('svg .tk')).toHaveCount(4);
  const res = (p: typeof D) => p.locator('dice-stage .r').last();
  // Desde la ficha, con ventaja
  await P.locator('aside nav').last().getByRole('tab', { name: 'Mi ficha' }).click(); await P.getByRole('button', { name: /Sigilo/ }).click(); await P.getByRole('button', { name: 'Ventaja', exact: true }).click();
  await P.waitForTimeout(500); await shot(P, info, '60-rodando');
  await expect(res(P)).toContainText('Sigilo', { timeout: 15_000 }); await expect(res(D)).toContainText('Lía', { timeout: 15_000 }); await expect(res(P).locator('.drop')).toHaveCount(1);
  expect(await res(P).locator('.t').textContent()).toBe(await res(D).locator('.t').textContent());
  await P.waitForTimeout(350); await shot(P, info, '61-resultado');
  // Bandeja: todos los dados
  await P.getByRole('tab', { name: 'Dados' }).click();
  for (const d of [4, 6, 8, 10, 12, 20, 100]) await P.getByRole('button', { name: `Añadir d${d}`, exact: true }).click();
  await P.getByRole('button', { name: 'Sumar al modificador' }).click(); await P.getByRole('button', { name: /^Tirar 1d4\+1d6\+1d8\+1d10\+1d12\+1d20\+1d100\+1$/ }).click();
  await expect(res(P)).toContainText('1d100'); await P.waitForTimeout(400); await shot(P, info, '62-todos');
  await expect(P.locator('dice-tray li')).toHaveCount(2);
  await P.getByRole('button', { name: 'Silenciar los dados' }).click(); await P.reload(); await P.locator('aside nav').last().getByRole('tab', { name: 'Dados' }).click();
  await expect(P.getByRole('button', { name: 'Activar el sonido de los dados' })).toBeVisible(); await expect(P.locator('dice-tray li')).toHaveCount(2);
  // El DM tira en secreto desde la ficha de un enemigo o desde la bandeja
  await D.getByRole('tab', { name: 'Dados' }).click(); await D.getByLabel(/Tirar en secreto/).check(); await D.getByRole('button', { name: 'Tirar 1d20' }).click();
  await expect(D.locator('dice-tray li')).toHaveCount(3); await shot(D, info, '63-dm'); await expect(P.locator('dice-tray li')).toHaveCount(2);
  const q = await at(D, 'Lía'); await D.mouse.click(q.x, q.y); await D.getByRole('button', { name: 'Ver hoja' }).click(); await D.getByRole('tab', { name: 'Combate' }).click(); await D.getByRole('button', { name: /Estoque/ }).click(); await D.getByRole('button', { name: 'Daño crítico' }).click();
  await expect(res(D)).toContainText('2d8'); await shot(D, info, '64-dm-hoja');
  expect(dm.errors).toEqual([]); expect(pl.errors).toEqual([]);
});
