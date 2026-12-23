import { expect, test } from '@playwright/test';
import { shot } from './helpers';
import { at, table } from './seed';

test('combate por turnos y regla de medir', async ({ browser }, info) => {
  const { dm, pl, c } = await table(browser, info); const D = dm.page, P = pl.page; D.on('dialog', (d) => d.accept());
  await D.goto(`/mesa/${c.id}`); await P.goto(`/mesa/${c.id}`); await expect(P.locator('svg .tk')).toHaveCount(4);
  await D.getByRole('button', { name: 'Iniciar combate' }).click();
  await expect(D.locator('turn-bar li')).toHaveCount(5); await expect(P.locator('turn-bar li')).toHaveCount(4);
  await shot(P, info, '90-iniciativa'); await P.getByRole('button', { name: 'Tirar iniciativa' }).click();
  await expect(D.getByRole('button', { name: /^Lía, iniciativa \d+$/ })).toBeVisible();
  for (let i = 0; i < 6 && !(await P.getByText('¡Te toca!').isVisible()); i++) { const n = await D.locator('turn-bar .cur').getAttribute('aria-label'); await D.getByRole('button', { name: 'Siguiente' }).click(); await expect(D.locator('turn-bar .cur')).not.toHaveAttribute('aria-label', n!); await P.waitForTimeout(250); }
  await expect(P.getByText('¡Te toca!')).toBeVisible(); await P.waitForTimeout(1800); await shot(P, info, '91-te-toca'); await shot(D, info, '92-turnos-dm');
  await P.getByRole('button', { name: 'Medir' }).click(); const a = await at(P, 'Lía'), b = await at(P, 'Goblin 2');
  await P.mouse.move(a.x, a.y); await P.mouse.down(); await P.mouse.move(b.x, b.y, { steps: 4 }); await P.mouse.up(); await expect(P.locator('.dist')).toHaveText(/12 m · 8 casillas/); await shot(P, info, '93-medir');
  expect((await at(P, 'Lía')).x).toBeCloseTo(a.x, 0); await P.getByRole('button', { name: 'Medir' }).click(); await expect(P.locator('.dist')).toHaveCount(0);
  await D.getByRole('button', { name: 'Terminar combate' }).click(); await expect(P.locator('turn-bar li')).toHaveCount(0);
  expect(dm.errors).toEqual([]); expect(pl.errors).toEqual([]);
});
