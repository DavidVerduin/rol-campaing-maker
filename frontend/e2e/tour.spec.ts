import { expect, Page, test } from '@playwright/test';
import { TOURS } from '../src/app/tour/steps';
import { call, newUser, shot } from './helpers';
import { at, dragToken, table } from './seed';

const reset = (api: any) => call(api, 'PATCH', '/auth/me', { tours: [] });
const card = (p: Page) => p.locator('tour-view .card');
/** La tarjeta entera en pantalla y sin tapar lo que señala (salvo el mapa, que ocupa casi todo). */
async function fits(p: Page, title: string, big = false) {
  await expect(card(p).getByRole('heading', { name: title, exact: true })).toBeVisible(); await p.waitForTimeout(450);
  const c = (await card(p).boundingBox())!, v = p.viewportSize()!; expect(c.x, title).toBeGreaterThanOrEqual(0); expect(c.y, title).toBeGreaterThanOrEqual(0); expect(c.x + c.width, title).toBeLessThanOrEqual(v.width); expect(c.y + c.height, title).toBeLessThanOrEqual(v.height);
  const hole = p.locator('tour-view .hole'), h = (await hole.count()) ? await hole.boundingBox() : null; if (h && !big) expect(Math.min(c.x + c.width, h.x + h.width) - Math.max(c.x, h.x) > 1 && Math.min(c.y + c.height, h.y + h.height) - Math.max(c.y, h.y) > 1, `la tarjeta tapa «${title}»`).toBe(false);
}
const next = (p: Page) => card(p).getByRole('button', { name: /Siguiente|Saltar|Terminar/ }).click();

test('inicio y campaña: se ofrece una vez, se recorre y se repite', async ({ browser }, info) => {
  const u = await newUser(browser, info, 'Nora', true), p = u.page;
  await p.goto('/'); await fits(p, 'Te damos la bienvenida'); await shot(p, info, '180-bienvenida'); await p.getByRole('button', { name: 'Enséñame' }).click();
  for (const s of TOURS.inicio.slice(1)) { await fits(p, s.title); if (s.title === 'Para dirigir') await shot(p, info, '181-para-dirigir'); await next(p); }
  await expect(card(p)).toHaveCount(0); await p.reload(); await expect(p.getByText('Tu mesa está vacía')).toBeVisible(); await p.waitForTimeout(900); await expect(card(p)).toHaveCount(0);
  await p.getByRole('button', { name: 'Ver el tutorial' }).click(); await fits(p, 'Para dirigir'); await p.keyboard.press('Escape'); await expect(card(p)).toHaveCount(0);
  const c = await call(u.api, 'POST', '/campaigns', { name: 'La mina' }); await p.goto(`/campana/${c.id}`); await fits(p, 'Tu campaña'); await p.getByRole('button', { name: 'Enséñame' }).click();
  for (const s of TOURS.campana.slice(1)) { await fits(p, s.title); if (s.title === 'Invita a tu grupo') await shot(p, info, '182-invita'); await next(p); }
  await expect(card(p)).toHaveCount(0); expect(u.errors).toEqual([]);
});

test('jugador: practica con su ficha y sus dados', async ({ browser }, info) => {
  const { pl, dm, c } = await table(browser, info), P = pl.page; await reset(pl.api); await P.goto(`/mesa/${c.id}`);
  await fits(P, 'Tu sitio en la mesa'); await P.getByRole('button', { name: 'Enséñame' }).click(); await fits(P, 'Mueve tu ficha'); await shot(P, info, '183-mueve');
  const a = await at(P, 'Lía'); await dragToken(P, 'Lía', 40, 0); await expect(P.getByText('¡Eso es!')).toBeVisible(); expect((await at(P, 'Lía')).x).toBeGreaterThan(a.x + 5);
  await fits(P, 'El mapa', true); // avanza solo
  await next(P);
  for (const s of TOURS['mesa-jugador'].slice(3)) {
    if (s.title === 'Crea tu personaje') continue; // ya tiene
    await fits(P, s.title); if (s.title === 'Mi ficha') await shot(P, info, '184-mi-ficha');
    if (s.goal) { await P.getByRole('button', { name: /^Tirar 1d20/ }).click(); await expect(P.getByText(s.done!)).toBeVisible(); await shot(P, info, '185-tirada'); continue; } // avanza solo
    await next(P);
  }
  await expect(card(P)).toHaveCount(0); if (info.project.name !== 'pc') await P.locator('aside nav').last().getByRole('tab', { name: 'Dados' }).click();
  await P.locator('aside nav').last().getByRole('tab', { name: 'Manual' }).click(); await P.getByRole('button', { name: 'Ver el tutorial de la mesa' }).click(); await fits(P, 'Mueve tu ficha');
  expect(pl.errors).toEqual([]); expect(dm.errors).toEqual([]);
});

test('sin personaje señala dónde crearlo', async ({ browser }, info) => {
  const { dm, c } = await table(browser, info), u = await newUser(browser, info, 'Iris', true); await call(u.api, 'POST', `/invites/${(await call(dm.api, 'GET', `/campaigns/${c.id}`)).inviteCode}`);
  await u.page.goto(`/mesa/${c.id}`); await u.page.getByRole('button', { name: 'Enséñame' }).click();
  for (const t of ['El mapa', 'Medir y marcar', 'Crea tu personaje', 'Tira un dado']) { await fits(u.page, t, t === 'El mapa'); await next(u.page); }
  await fits(u.page, 'Manual'); expect(u.errors).toEqual([]);
});

test('DM: editor de mapas, mesa y rechazarlos todos', async ({ browser }, info) => {
  const { dm, c, s } = await table(browser, info), D = dm.page; await reset(dm.api);
  const e = await call(dm.api, 'POST', `/campaigns/${c.id}/scenes`, { name: 'Vacío', width: 1960, height: 1400 }); await D.goto(`/mesa/${c.id}?escena=${e.id}&dibujar=1`);
  await fits(D, 'Dibuja tu mapa'); await D.getByRole('button', { name: 'Enséñame' }).click(); await fits(D, 'Haz una sala', true); await shot(D, info, '186-sala');
  const b = (await D.locator('mesa-board').boundingBox())!; await D.mouse.move(b.x + b.width * .3, b.y + b.height * .3); await D.mouse.down(); await D.mouse.move(b.x + b.width * .6, b.y + b.height * .5, { steps: 6 }); await D.mouse.up();
  await expect(D.getByText('¡Ya tienes una sala!')).toBeVisible(); await next(D);
  for (const x of TOURS.mapa.slice(2)) { await fits(D, x.title); await next(D); }
  await D.getByRole('button', { name: 'Listo' }).click(); await fits(D, 'Tu mesa'); await D.getByRole('button', { name: 'Enséñame' }).click();
  for (const x of TOURS['mesa-dm'].slice(1)) { await fits(D, x.title, x.at === 'mesa-board'); if (['Niebla', 'Notas'].includes(x.title)) await shot(D, info, `187-dm-${x.title.toLowerCase()}`); await next(D); }
  await expect(card(D)).toHaveCount(0);
  await reset(dm.api); await D.goto(`/mesa/${c.id}?escena=${s.id}`); await fits(D, 'Tu mesa'); await D.getByRole('button', { name: 'No ofrecer más tutoriales' }).click(); await expect(card(D)).toHaveCount(0);
  await D.goto('/'); await expect(D.getByText('La mina perdida')).toBeVisible(); await D.waitForTimeout(900); await expect(card(D)).toHaveCount(0); expect(dm.errors).toEqual([]);
});
