import { expect, test } from '@playwright/test';
import { shot } from './helpers';
import { at, table } from './seed';

test('niebla: descubrir, tapar, pincel y deshacer', async ({ browser }, info) => {
  const { dm, pl, c } = await table(browser, info); const D = dm.page, P = pl.page;
  await D.goto(`/mesa/${c.id}`); await P.goto(`/mesa/${c.id}`); await expect(P.locator('svg .tk')).toHaveCount(4);
  if (info.project.name !== 'pc') await expect(D.locator('aside.open')).toHaveCount(0);
  await D.getByRole('button', { name: 'Niebla de guerra' }).click(); await expect(P.locator('svg .tk')).toHaveCount(1); await expect(D.locator('svg .tk')).toHaveCount(5);
  // Un rectángulo alrededor de Lía y otro sobre Goblin 2
  const drag = async (n: string, r: number) => { const q = await at(D, n); await D.mouse.move(q.x - r, q.y - r); await D.mouse.down(); await D.mouse.move(q.x, q.y, { steps: 3 }); await D.mouse.move(q.x + r, q.y + r, { steps: 3 }); await D.mouse.up(); };
  await drag('Lía', info.project.name === 'movil' ? 25 : 60); await drag('Goblin 2', 14); await expect(P.locator('svg .tk[aria-label="Goblin 2"]')).toBeVisible(); await expect(P.locator('svg .tk[aria-label="Goblin 1"]')).toHaveCount(0);
  await D.getByRole('radio', { name: 'Pincel' }).click(); const q = await at(D, 'Goblin 1'); await D.mouse.move(q.x - 20, q.y); await D.mouse.down(); await D.mouse.move(q.x + 10, q.y + 6, { steps: 5 }); await D.mouse.up();
  await expect(P.locator('svg .tk[aria-label="Goblin 1"]')).toBeVisible(); await shot(D, info, '80-niebla-dm'); await shot(P, info, '81-niebla-jugador');
  await D.getByRole('button', { name: 'Deshacer' }).click(); await expect(P.locator('svg .tk[aria-label="Goblin 1"]')).toHaveCount(0);
  await D.getByRole('button', { name: 'Descubrir todo' }).click(); await expect(P.locator('svg .tk')).toHaveCount(4); await D.getByRole('button', { name: 'Listo' }).click(); await expect(D.locator('fog-tools')).toHaveCount(0);
  expect(dm.errors).toEqual([]); expect(pl.errors).toEqual([]);
});
