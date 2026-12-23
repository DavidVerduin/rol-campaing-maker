import { Browser, expect, test, TestInfo } from '@playwright/test';
import { face } from './fixtures';
import { call, newUser, shot } from './helpers';
import { at, dragToken, image, seedScene } from './seed';

export async function table(browser: Browser, info: TestInfo) {
  const dm = await newUser(browser, info, 'Marta'), pl = await newUser(browser, info, 'Luis');
  const seed = await seedScene(dm.page);
  const inv = (await call(dm.api, 'GET', `/campaigns/${seed.c.id}`)).inviteCode;
  await call(pl.api, 'POST', `/invites/${inv}`);
  const portraitId = await image(pl.page, 'lia', await face(pl.page, 210));
  const pc = await call(pl.api, 'POST', `/campaigns/${seed.c.id}/characters`, { name: 'Lía', portraitId, sheet: { className: 'Pícara', level: 3, race: 'Elfa', ac: 14, abilities: { str: 8, dex: 17, con: 14, int: 12, wis: 10, cha: 13 }, saves: ['dex', 'int'], skills: { stealth: 2, acrobatics: 1, perception: 1 }, hp: { value: 18, max: 24 }, resources: [{ label: 'Maná', value: 4, max: 6 }], attacks: [{ name: 'Estoque', bonus: '+5', damage: '1d8+3 perforante' }] } });
  await seed.add({ characterId: pc.id, x: 385, y: 315 });
  await seed.add({ kind: 'enemy', name: 'Emboscada', hidden: true, x: 595, y: 805 });
  return { dm, pl, pc, ...seed };
}

test('la partida en vivo: mover, ocultar, vida y cambio de escenario', async ({ browser }, info) => {
  const { dm, pl, c, s } = await table(browser, info); const D = dm.page, P = pl.page, tk = (n: string) => `svg .tk[aria-label="${n}"]`;
  await D.goto(`/mesa/${c.id}`); await P.goto(`/campana/${c.id}`);
  await P.getByRole('link', { name: 'Jugar' }).click();
  await expect(P.locator(tk('Lía'))).toBeVisible(); await expect(P.locator('svg .tk')).toHaveCount(4); await expect(D.locator('svg .tk')).toHaveCount(5);
  await shot(P, info, '50-jugador');
  // El jugador mueve su ficha y el DM lo ve
  const a = await at(D, 'Lía'); await dragToken(P, 'Lía', 30, 25);
  await expect.poll(async () => (await at(D, 'Lía')).x - a.x).toBeGreaterThan(10);
  // No puede mover la de un enemigo
  await P.getByRole('button', { name: 'Ver todo' }).click();
  await dragToken(P, 'Goblin 1', 30, 25); await P.waitForTimeout(300);
  const gob = (await call(dm.api, 'GET', `/scenes/${s.id}`)).tokens.find((t: any) => t.name === 'Goblin 1'); expect(gob.x).toBe(805);
  // Pulsar un enemigo enseña lo público; pulsar la suya abre su hoja
  await P.getByRole('button', { name: 'Ver todo' }).click();
  let q = await at(P, 'Goblin 2'); await P.mouse.click(q.x, q.y); await expect(P.getByRole('dialog', { name: 'Goblin 2' })).toBeVisible(); await expect(P.getByText('2 / 7')).toHaveCount(0);
  q = await at(P, 'Lía'); await P.mouse.click(q.x, q.y); await expect(P.getByRole('tab', { name: 'Tiradas' })).toBeVisible();
  await P.waitForTimeout(300); await shot(P, info, '51-jugador-ficha');
  // Vida desde la hoja → tablero del DM
  await P.getByLabel('Cantidad de vida').fill('6'); await P.getByRole('button', { name: 'Daño' }).click();
  await expect(D.locator(`${tk('Lía')} .bt`).first()).toHaveText('12/24');
  await P.getByRole('tab', { name: 'Dudas' }).click(); await P.getByLabel('Buscar una regla').fill('derrib'); await expect(P.getByText('Solo te arrastras')).toBeVisible(); await shot(P, info, '52-dudas');
  // El DM prepara otro escenario sin que se vea y luego lo enseña
  const s2 = await call(dm.api, 'POST', `/campaigns/${c.id}/scenes`, { name: 'Bosque' });
  await expect(D.locator('select option')).toHaveCount(2); await D.getByLabel('Escenario', { exact: true }).first().selectOption(s2.id);
  await expect(D.getByRole('button', { name: /Mostrar/ })).toBeVisible(); await expect(P.locator('header')).toContainText('La cripta');
  await D.getByRole('button', { name: /Mostrar/ }).click(); await expect(P.locator('header')).toContainText('Bosque');
  expect(dm.errors).toEqual([]); expect(pl.errors).toEqual([]);
});

test('se reconecta solo y señala en el mapa', async ({ browser }, info) => {
  const { dm, pl, c } = await table(browser, info);
  await pl.page.addInitScript(() => { const W = WebSocket; (window as any).socks = []; (window as any).WebSocket = class extends W { constructor(u: string) { super(u); (window as any).socks.push(this); } }; });
  await dm.page.goto(`/mesa/${c.id}`); await pl.page.goto(`/mesa/${c.id}`);
  await expect(pl.page.locator('svg .tk')).toHaveCount(4);
  await pl.page.evaluate(() => (window as any).socks[0].close());
  await expect(pl.page.getByText('Reconectando')).toBeVisible(); await expect(pl.page.getByText('Reconectando')).toHaveCount(0);
  const p = await at(dm.page, 'Goblin 2'); await dm.page.mouse.move(p.x, p.y); await dm.page.mouse.down(); await dm.page.waitForTimeout(700); await dm.page.mouse.up();
  await expect(pl.page.locator('.pt')).toContainText('Marta');
  expect(dm.errors).toEqual([]);
});
