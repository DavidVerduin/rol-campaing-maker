import { expect, Page, test } from '@playwright/test';
import { call, shot } from './helpers';
import { at, table } from './seed';

/** Dónde está pintado el mapa: posición y zoom. */
const map = (p: Page) => p.locator('mesa-board svg.top > g').getAttribute('transform').then((t) => t!.match(/-?[\d.]+/g)!.map(Number));
const still = async (p: Page, before: number[], why: string) => { await p.waitForTimeout(350); const now = await map(p); now.forEach((n, i) => expect(Math.abs(n - before[i]), `${why}: ${before} → ${now}`).toBeLessThan(1)); };
/** La ficha elegida se ve: no la tapa ningún panel. */
const seen = async (p: Page, name: string) => { await p.waitForTimeout(350); const b = (await p.locator('mesa-board').boundingBox())!, t = await at(p, name); expect(t.y).toBeGreaterThan(b.y); expect(t.y).toBeLessThan(b.y + b.height); };

test('elegir una ficha no mueve el mapa, desde el tablero, la lista ni los turnos', async ({ browser }, info) => {
  const { dm, pl, c, s } = await table(browser, info); const D = dm.page, P = pl.page, pc = info.project.name === 'pc';
  await call(dm.api, 'POST', `/scenes/${s.id}/combat`); await D.goto(`/mesa/${c.id}`); await P.goto(`/mesa/${c.id}`); await expect(D.locator('turn-bar li')).toHaveCount(5); await expect(P.locator('turn-bar li')).toHaveCount(4); await D.waitForTimeout(300);
  for (const zoom of [false, true]) { // con el mapa entero a la vista y ampliado
    if (zoom) { await D.getByRole('button', { name: 'Acercar' }).click(); await P.mouse.move(200, 300); await P.mouse.wheel(0, -200); await P.waitForTimeout(200); }
    const d = await map(D), p = await map(P), g = await at(D, 'Goblin 1');
    await D.mouse.click(g.x, g.y); await expect(D.locator('mesa-token-editor h2')).toHaveText('Goblin 1'); await still(D, d, 'DM, tablero');
    await D.getByRole('button', { name: 'Cerrar ficha' }).click(); await D.locator('mesa-tokens .tk').filter({ hasText: 'Lía' }).click(); await expect(D.locator('mesa-token-editor h2')).toHaveText('Lía'); await still(D, d, 'DM, lista');
    await D.locator('turn-bar button[aria-label^="Sildar"]').click(); await expect(D.locator('mesa-token-editor h2')).toHaveText('Sildar'); await still(D, d, 'DM, turnos');
    if (!pc) { await D.getByRole('tab', { name: 'Fichas' }).click(); await still(D, d, 'DM, al cerrar el panel'); }
    await P.locator('turn-bar button[aria-label^="Goblin 2"]').click(); await expect(P.getByRole('dialog', { name: 'Goblin 2' })).toBeVisible(); await still(P, p, 'jugador, turnos');
    await P.locator('turn-bar button[aria-label^="Lía"]').click(); await expect(P.locator('sheet-view')).toBeVisible(); if (pc) await still(P, p, 'jugador, su ficha'); else await seen(P, 'Lía');
    if (!pc) { await P.getByRole('tab', { name: 'Mi ficha' }).click(); await still(P, p, 'jugador, al cerrar el panel'); }
  }
  // Centrar, solo si se pide
  await D.locator('turn-bar button[aria-label^="Sildar"]').click(); await D.getByRole('button', { name: 'Centrar en el mapa' }).click(); await D.waitForTimeout(350);
  const b = (await D.locator('mesa-board').boundingBox())!, q = await at(D, 'Sildar'); expect(Math.abs(q.x - b.x - b.width / 2)).toBeLessThan(3); expect(Math.abs(q.y - b.y - b.height / 2)).toBeLessThan(3); await shot(D, info, '200-centrar');
  expect(dm.errors).toEqual([]); expect(pl.errors).toEqual([]);
});

test('si el panel tapa la ficha elegida, el mapa se desplaza lo justo', async ({ browser }, info) => {
  test.skip(info.project.name === 'pc', 'En PC el panel siempre está abierto');
  const { dm, c, s, add } = await table(browser, info); const D = dm.page;
  await call(dm.api, 'PATCH', `/scenes/${s.id}`, { width: 900, height: 1500 }); await add({ kind: 'enemy', name: 'Fondo', x: 455, y: 1435 });
  await D.goto(`/mesa/${c.id}`); await expect(D.locator('svg .tk')).toHaveCount(6); await D.waitForTimeout(300);
  const before = await map(D), q = await at(D, 'Fondo'); await D.mouse.click(q.x, q.y); await expect(D.locator('mesa-token-editor h2')).toHaveText('Fondo'); await D.waitForTimeout(400);
  const now = await map(D), b = (await D.locator('mesa-board').boundingBox())!, t = await at(D, 'Fondo');
  expect(now[2]).toBe(before[2]); expect(now[0]).toBe(before[0]); expect(now[1]).toBeLessThan(before[1]); expect(t.y).toBeLessThan(b.y + b.height); expect(t.y).toBeGreaterThan(b.y + b.height - 90); await shot(D, info, '201-panel');
  await D.getByRole('tab', { name: 'Fichas' }).click(); await still(D, before, 'al cerrar vuelve a su sitio'); expect(dm.errors).toEqual([]);
});
