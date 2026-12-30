import { expect, Page, test } from '@playwright/test';
import { fit } from '../src/app/mesa/talk-fit';
import { call, newUser, shot } from './helpers';

test('pantalla de diálogo: añadir, hablar, ocultar y sacar, a la vista de toda la mesa', async ({ browser }, info) => {
  const D = await newUser(browser, info, 'Marta'), P = await newUser(browser, info, 'Luis'), d = D.page, p = P.page, wide = info.project.name === 'pc';
  test.setTimeout(120_000);
  // Aquí no hay tarjeta gráfica: cada fotograma de una transición con retratos grandes cuesta 200 ms, y se acumulan hasta agotar la prueba
  await d.emulateMedia({ reducedMotion: 'reduce' }); await p.emulateMedia({ reducedMotion: 'reduce' });
  const c = await call(D.api, 'POST', '/campaigns', { name: 'La mina perdida' }); await call(P.api, 'POST', `/invites/${c.inviteCode}`);
  await call(P.api, 'POST', `/campaigns/${c.id}/characters`, { name: 'Lía', portraitId: 'ico:picaro' }); for (const [name, i] of [['Gundren', 'guerrero'], ['Sildar', 'paladin']]) await call(D.api, 'POST', `/campaigns/${c.id}/characters`, { kind: 'npc', name, portraitId: `ico:${i}` });
  const cast = (pg: Page) => pg.locator('talk-stage figure'), names = (pg: Page) => cast(pg).evaluateAll((l) => l.map((e) => (e as HTMLElement).dataset['cast'])), on = (pg: Page) => pg.locator('talk-stage figure.on').evaluateAll((l) => l.map((e) => (e as HTMLElement).dataset['cast']));
  /** Todos enteros dentro de la pantalla de diálogo, sin pisarse y con su imagen cargada. */
  const fits = async (pg: Page) => expect.poll(() => pg.evaluate(() => {
    const s = document.querySelector('talk-stage')!.getBoundingClientRect(), l = [...document.querySelectorAll('talk-stage figure')].map((f) => ({ r: f.querySelector('.ph')!.getBoundingClientRect(), c: f.querySelector('figcaption')!.getBoundingClientRect(), i: f.querySelector('img')!.naturalWidth }));
    const inside = l.every(({ r, c, i }) => i > 0 && r.left >= s.left - 1 && r.right <= s.right + 1 && r.top >= s.top - 1 && c.bottom <= s.bottom + 1 && r.width > 60), apart = l.every((a, n) => l.every((b, m) => m <= n || a.r.right <= b.r.left + 6 || b.r.right <= a.r.left + 6 || a.r.bottom <= b.r.top || b.r.bottom <= a.r.top));
    return inside && apart;
  }), { timeout: 15000 }).toBe(true);
  // Se crea desde la campaña
  await d.goto(`/campana/${c.id}?tab=escenarios`); await d.getByRole('button', { name: 'Nuevo escenario' }).click(); await d.getByLabel('Nombre', { exact: true }).fill('En la posada'); await expect(d.getByRole('radio', { name: 'Dibujarlo' })).toBeVisible(); await d.getByRole('radio', { name: /^Diálogo/ }).click(); await expect(d.getByRole('radio', { name: 'Dibujarlo' })).toHaveCount(0); await d.waitForTimeout(250); await shot(d, info, '340-nuevo');
  await d.getByRole('button', { name: 'Crear y preparar' }).click(); await expect(d.getByText('¿Quién está hablando?')).toBeVisible(); await expect(d.locator('mesa-board, turn-bar > *, [aria-label="Medir"], [aria-label="Niebla de guerra"], [aria-label="Iniciar combate"]')).toHaveCount(0);
  // Añadir con un toque, y uno nuevo al vuelo
  if (!wide) await d.getByRole('tab', { name: 'Personajes' }).click(); await d.getByRole('button', { name: 'Añadir a Gundren' }).click(); await d.getByRole('button', { name: 'Añadir a Lía' }).click(); await expect.poll(() => names(d)).toEqual(['Gundren', 'Lía']);
  await d.getByLabel('Nombre del PNJ').fill('Toblen'); await d.getByRole('button', { name: 'Añadir', exact: true }).click(); await expect.poll(() => names(d)).toEqual(['Gundren', 'Lía', 'Toblen']); await expect(d.getByRole('button', { name: 'Añadir a Lía' })).toHaveCount(0);
  // El jugador lo ve al mostrarlo, con sus propias herramientas y ninguna del mapa
  await p.goto(`/mesa/${c.id}`); await expect.poll(() => names(p), { timeout: 15000 }).toEqual(['Gundren', 'Lía', 'Toblen']); await expect(p.locator('mesa-board, [aria-label="Medir"]')).toHaveCount(0); await expect(p.locator('mesa-player aside > nav [role=tab]')).toHaveText(['Mi ficha', 'Dados', 'Manual']); await expect(p.locator('talk-stage button')).toHaveCount(0);
  // Habla uno: se resalta en todas las pantallas. Otra vez, y no habla nadie
  await d.getByRole('button', { name: 'Toblen habla' }).click(); await expect.poll(() => on(p), { timeout: 15000 }).toEqual(['Toblen']); await expect.poll(() => on(d)).toEqual(['Toblen']); await expect.poll(() => cast(p).first().locator('.ph').evaluate((e) => getComputedStyle(e).filter)).toContain('blur'); await fits(d); await fits(p); await p.waitForTimeout(400); await shot(p, info, '341-habla'); await shot(d, info, '342-dm');
  await d.getByRole('button', { name: 'Toblen habla' }).click(); await expect.poll(() => on(p), { timeout: 15000 }).toEqual([]);
  // Oculto: el jugador no recibe ni su nombre
  let raw = ''; p.on('websocket', (w) => w.on('framereceived', (f) => { raw += f.payload; })); await d.getByRole('button', { name: 'Ocultar a Gundren' }).click(); await expect.poll(() => names(p), { timeout: 15000 }).toEqual(['Lía', 'Toblen']); await p.reload(); await expect.poll(() => names(p), { timeout: 15000 }).toEqual(['Lía', 'Toblen']); expect(raw).not.toContain('Gundren'); await d.getByRole('button', { name: 'Mostrar a Gundren' }).click(); await expect.poll(() => names(p), { timeout: 15000 }).toHaveLength(3);
  // Fuera con la x: vuelve a la lista
  await d.getByRole('button', { name: 'Sacar a Toblen de la conversación' }).click(); await expect.poll(() => names(p), { timeout: 15000 }).toEqual(['Gundren', 'Lía']); await expect(d.getByRole('button', { name: 'Añadir a Toblen' })).toBeVisible();
  // Arrastrando, en los dos sentidos
  if (wide) { await d.getByRole('button', { name: 'Añadir a Sildar' }).dragTo(d.locator('talk-stage')); await expect.poll(() => names(p), { timeout: 15000 }).toEqual(['Gundren', 'Lía', 'Sildar']); await d.locator('[data-cast="Sildar"] .ph').dragTo(d.locator('talk-cast')); await expect.poll(() => names(p), { timeout: 15000 }).toEqual(['Gundren', 'Lía']); expect(await on(p)).toEqual([]); }
  // Hasta ocho, enteros y sin pisarse
  for (const [i, n] of ['Barthen', 'Halia', 'Linene', 'Garaele', 'Harbin', 'Daran'].entries()) { const x = await call(D.api, 'POST', `/campaigns/${c.id}/characters`, { kind: 'npc', name: n, portraitId: `ico:${['mago', 'bardo', 'monje', 'clerigo', 'guardia', 'explorador'][i]}` }); await call(D.api, 'POST', `/scenes/${new URL(d.url()).searchParams.get('escena')}/tokens`, { characterId: x.id }); }
  await expect.poll(() => names(p), { timeout: 15000 }).toHaveLength(8); await fits(p); await d.getByRole('button', { name: 'Halia habla' }).click(); await expect.poll(() => on(p), { timeout: 15000 }).toEqual(['Halia']); await p.waitForTimeout(400); await shot(p, info, '343-ocho'); if (!wide) await d.getByRole('tab', { name: 'Personajes' }).click(); await d.waitForTimeout(400); await fits(d); await shot(d, info, '344-ocho-dm');
  // En la lista de escenarios se distingue, y volver a un mapa devuelve sus herramientas
  await call(D.api, 'POST', `/campaigns/${c.id}/scenes`, { name: 'Bosque' }); await d.goto(`/campana/${c.id}?tab=escenarios`); await expect(d.getByText('Diálogo · 8 personajes')).toBeVisible(); await d.goto(`/mesa/${c.id}`); await d.getByLabel('Escenario', { exact: true }).selectOption({ label: 'Bosque' }); await expect(d.getByRole('button', { name: 'Niebla de guerra' })).toBeVisible(); await expect(d.locator('talk-stage')).toHaveCount(0);
  expect(D.errors).toEqual([]); expect(P.errors).toEqual([]);
});

test('el reparto aprovecha el sitio', () => {
  expect(fit(1, 1000, 700)).toEqual({ cols: 1, size: 360 }); expect(fit(8, 1000, 700).cols).toBe(4); expect(fit(3, 370, 700).cols).toBe(2); expect(fit(2, 370, 300).cols).toBe(2);
});
