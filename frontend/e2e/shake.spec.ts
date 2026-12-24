import { expect, Page, test } from '@playwright/test';
import { shot } from './helpers';
import { table } from './seed';

/** Vaivén del sensor: fuerza (m/s²) y número de cambios de sentido, a 60 muestras por segundo. */
const move = (p: Page, force: number, turns: number) => p.evaluate(async ([force, turns]) => {
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const send = (x: number) => dispatchEvent(new DeviceMotionEvent('devicemotion', { acceleration: { x, y: 1, z: 0 }, interval: 16 }));
  for (let i = 0; i < turns; i++) for (let k = 0; k < 6; k++) { send((i % 2 ? -1 : 1) * force * Math.sin(((k + .5) / 6) * Math.PI)); await wait(16); }
  for (let i = 0; i < 30; i++) { send(.2); await wait(16); }
}, [force, turns]);

test('sacudir el móvil tira la bandeja o la tirada abierta', async ({ browser }, info) => {
  const { pl, c } = await table(browser, info), P = pl.page;
  await P.goto(`/mesa/${c.id}`); await expect(P.locator('svg .tk')).not.toHaveCount(0); const res = P.locator('dice-stage .r').last();
  const tab = (n: string) => P.locator('aside nav').last().getByRole('tab', { name: n }).click();
  if (info.project.name === 'pc') { await tab('Dados'); await expect(P.getByRole('button', { name: 'Tirar 1d20' })).toBeVisible(); await expect(P.getByText(/Sacud|sacud/)).toHaveCount(0); return; }
  // Con la bandeja cerrada: 1d20
  await move(P, 25, 8); await expect(res).toContainText('1d20'); await P.waitForTimeout(1300);
  await tab('Dados'); await P.getByRole('button', { name: 'Añadir d6', exact: true }).click(); await P.getByRole('button', { name: 'Añadir d6', exact: true }).click();
  await expect(P.getByLabel('Sacude el móvil para tirar')).toBeChecked(); await shot(P, info, '130-sacudir');
  // Caminar (flojo) y un golpe seco (un solo vaivén) no tiran
  await move(P, 8, 12); await move(P, 40, 2); await P.waitForTimeout(400); await expect(P.locator('dice-tray li')).toHaveCount(1);
  await move(P, 25, 8); await expect(res).toContainText('2d6'); await expect(P.locator('dice-tray li')).toHaveCount(2); await P.waitForTimeout(1300);
  // Desactivado, no tira
  await P.getByLabel('Sacude el móvil para tirar').uncheck(); await move(P, 25, 8); await P.waitForTimeout(400); await expect(P.locator('dice-tray li')).toHaveCount(2); await P.getByLabel('Sacude el móvil para tirar').check();
  // La tirada abierta en la ficha tiene prioridad; en un ataque, primero atacar y luego el daño
  await tab('Mi ficha'); await P.getByRole('tab', { name: 'Combate' }).click(); await P.getByRole('button', { name: /Estoque/ }).click();
  await expect(P.getByText('Sacude para atacar')).toBeVisible(); await shot(P, info, '131-sacudir-ficha');
  await move(P, 25, 8); await expect(res).toContainText('Estoque'); await expect(P.getByText('Sacude para tirar el daño')).toBeVisible(); await P.waitForTimeout(1300);
  await move(P, 25, 8); await expect(res).toContainText('Daño de Estoque');
  expect(pl.errors).toEqual([]);
});

test('sin conexión segura se explica y el puerto HTTPS funciona', async ({ browser }, info) => {
  test.skip(info.project.name === 'pc');
  const { pl, c } = await table(browser, info), P = pl.page;
  await P.addInitScript(() => Object.defineProperty(window, 'isSecureContext', { value: false }));
  await P.goto(`/mesa/${c.id}`); await P.getByRole('tab', { name: 'Dados' }).click(); await P.getByText('Tirar sacudiendo el móvil').click();
  const link = P.getByRole('link', { name: 'Entrar con conexión segura' }); await expect(link).toBeVisible(); await shot(P, info, '132-segura');
  const href = (await link.getAttribute('href'))!; expect(href).toMatch(/^https:\/\/127\.0\.0\.1:4701\/mesa\//);
  // Misma sesión y tiempo real por el puerto seguro
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, storageState: await pl.ctx.storageState(), viewport: info.project.use.viewport, hasTouch: true, isMobile: true });
  const S = await ctx.newPage(); await S.goto(href); await expect(S.locator('svg .tk')).not.toHaveCount(0); await expect(S.getByText('Reconectando…')).toHaveCount(0);
  await S.getByRole('tab', { name: 'Dados' }).click(); await S.getByRole('button', { name: 'Tirar 1d20' }).click(); await expect(S.locator('dice-stage .r').last()).toContainText('1d20');
  await ctx.close(); expect(pl.errors).toEqual([]);
});
