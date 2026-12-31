import type { Browser, TestInfo } from '@playwright/test';
import { Page } from '@playwright/test';
import { face, map } from './fixtures';
import { call, newUser } from './helpers';

export async function image(page: Page, name: string, data: Buffer): Promise<string> {
  const r = await page.request.post(`/api/assets?kind=image&name=${name}`, { data, headers: { 'content-type': 'image/png' } });
  return (await r.json()).id;
}
export const hp = (value: number, max: number, visible = false) => ({ label: 'Vida', value, max, color: '#d9534a', visible });
/** Campaña con un escenario con mapa y varias fichas. */
export async function seedScene(page: Page, grid: object = {}, easy = false) {
  const c = await call(page.request, 'POST', '/campaigns', { name: 'La mina perdida', easy });
  const mapId = await image(page, 'cripta', await map(page, 1400, 980));
  const s = await call(page.request, 'POST', `/campaigns/${c.id}/scenes`, { name: 'La cripta', mapId, width: 1400, height: 980, grid });
  const goblin = await image(page, 'goblin', await face(page, 100));
  const add = (b: object) => call(page.request, 'POST', `/scenes/${s.id}/tokens`, b);
  const g1 = await add({ kind: 'enemy', name: 'Goblin 1', imageId: goblin, x: 805, y: 245, bars: [hp(7, 7)] });
  await add({ kind: 'enemy', name: 'Goblin 2', imageId: goblin, x: 945, y: 385, bars: [hp(2, 7)] });
  await add({ kind: 'npc', name: 'Sildar', x: 175, y: 385 });
  return { c, s, g1, goblin, add };
}
/** Centro en pantalla de una ficha, ya quieta: al abrir la mesa, el mapa se pinta un instante antes de encajar. */
export async function at(page: Page, name: string) {
  const c = page.locator(`svg .tk[aria-label="${name}"] > circle`).first();
  await c.evaluate((e) => new Promise<void>((ok) => { let was = '', n = 0; const f = () => { const { x, y } = e.getBoundingClientRect(), k = `${x},${y}`; n = k === was ? n + 1 : 0; was = k; if (n > 3) ok(); else requestAnimationFrame(f); }; f(); }));
  const b = (await c.boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}
export async function dragToken(page: Page, name: string, dx: number, dy: number) {
  const p = await at(page, name);
  await page.mouse.move(p.x, p.y); await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(p.x + (dx * i) / 8, p.y + (dy * i) / 8);
  await page.mouse.up();
}

export async function table(browser: Browser, info: TestInfo, easy = false) {
  const dm = await newUser(browser, info, 'Marta'), pl = await newUser(browser, info, 'Luis');
  const seed = await seedScene(dm.page, {}, easy);
  const inv = (await call(dm.api, 'GET', `/campaigns/${seed.c.id}`)).inviteCode;
  await call(pl.api, 'POST', `/invites/${inv}`);
  const portraitId = await image(pl.page, 'lia', await face(pl.page, 210));
  const pc = await call(pl.api, 'POST', `/campaigns/${seed.c.id}/characters`, { name: 'Lía', portraitId, sheet: { className: 'Pícara', level: 3, race: 'Elfa', ac: 14, abilities: { str: 8, dex: 17, con: 14, int: 12, wis: 10, cha: 13 }, saves: ['dex', 'int'], skills: { stealth: 2, acrobatics: 1, perception: 1 }, hp: { value: 18, max: 24 }, resources: [{ label: 'Maná', value: 4, max: 6 }], attacks: [{ name: 'Estoque', bonus: '+5', damage: '1d8+3 perforante' }] } });
  await seed.add({ characterId: pc.id, x: 385, y: 315 });
  await seed.add({ kind: 'enemy', name: 'Emboscada', hidden: true, x: 595, y: 805 });
  return { dm, pl, pc, ...seed };
}
