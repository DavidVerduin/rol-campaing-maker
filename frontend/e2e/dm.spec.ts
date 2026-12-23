import { expect, test } from '@playwright/test';
import { shot } from './helpers';
import { table } from './seed';

test('enseñar imagen, ver como jugador, exportar e importar', async ({ browser }, info) => {
  const { dm, pl, c } = await table(browser, info); const D = dm.page, P = pl.page;
  await D.goto(`/mesa/${c.id}`); await P.goto(`/mesa/${c.id}`); await expect(D.locator('svg .tk')).toHaveCount(5);
  await D.getByRole('tab', { name: 'Notas' }).click(); await D.getByRole('button', { name: 'Enseñar imagen' }).click(); await D.locator('ui-library button.th').first().click();
  await expect(P.getByAltText('Imagen que enseña')).toBeVisible(); await P.waitForTimeout(400); await shot(P, info, '100-imagen'); await expect(D.getByText('Enseñando esta imagen')).toBeVisible();
  await P.getByRole('button', { name: 'Cerrar' }).click(); await expect(P.getByRole('button', { name: 'Ver imagen' })).toBeVisible(); await D.getByRole('button', { name: 'Retirar' }).click(); await expect(P.getByRole('button', { name: 'Ver imagen' })).toHaveCount(0);
  await D.getByRole('button', { name: 'Ver como jugador' }).click(); await expect(D.locator('svg .tk')).toHaveCount(4); await D.waitForTimeout(300); await shot(D, info, '101-como-jugador'); await D.getByRole('button', { name: 'Volver', exact: true }).click(); await expect(D.locator('svg .tk')).toHaveCount(5);
  await D.goto(`/campana/${c.id}?tab=ajustes`); const [d] = await Promise.all([D.waitForEvent('download'), D.getByRole('link', { name: 'Descargar copia' }).click()]); const file = await d.path();
  await shot(D, info, '102-ajustes'); await D.goto('/'); await D.getByRole('button', { name: 'Nueva campaña' }).first().click(); await shot(D, info, '103-importar');
  await D.locator('input[type=file]').setInputFiles({ name: d.suggestedFilename(), mimeType: 'application/x-tar', buffer: (await import('node:fs')).readFileSync(file) });
  await expect(D.getByText('Campaña importada')).toBeVisible(); await D.getByRole('link', { name: 'Abrir mesa' }).click(); await expect(D.locator('svg .tk')).toHaveCount(5);
  expect(dm.errors).toEqual([]); expect(pl.errors).toEqual([]);
});
