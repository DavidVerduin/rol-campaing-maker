import { expect as base, Page, test } from '@playwright/test';
import { call, shot } from './helpers';
import { table } from './seed';

const expect = base.configure({ timeout: 15_000 }); // con los dados rodando, este navegador va a tirones
const view = (p: Page) => p.locator('mesa-board svg.top > g').getAttribute('transform');
const who = (p: Page) => p.locator('turn-bar turn-duel .sd:not(.to) .cd:not(.out)'), goal = (p: Page) => p.locator('turn-bar turn-duel .to .cd:not(.out)');
/** Cómo está el mapa cuando deja de moverse: al abrirse un panel se desplaza para que se siga viendo la ficha elegida. Cuenta fotogramas y no tiempo, porque en una máquina cargada puede pasar más de medio segundo sin pintar ninguno. */
const still = (p: Page) => p.evaluate(() => new Promise<string>((ok) => { let was = '', n = 0; const f = () => { const b = document.querySelector('mesa-board')!, now = b.querySelector('svg.top > g')!.getAttribute('transform')!, k = `${now} ${b.clientHeight}`; n = k === was ? n + 1 : 0; was = k; if (n > 20) ok(now); else requestAnimationFrame(f); }; f(); }));
/** El ataque por pasos tiene su propia prueba: aquí se salta. */
const skip = async (p: Page) => { await p.locator('strike-stage .skip').click({ timeout: 8000 }).catch(() => {}); await expect(p.locator('strike-stage.on')).toHaveCount(0); };
const box = async (l: ReturnType<typeof who>) => (await l.boundingBox())!;

test('combate fácil: quien actúa y su objetivo en grande, con un panel para cada uno', async ({ browser }, info) => {
  test.setTimeout(120_000); const { dm, pl, c, s, add } = await table(browser, info, true), D = dm.page, P = pl.page, wide = info.project.name === 'pc', C = `/scenes/${s.id}/combat`;
  const ogre = await call(dm.api, 'POST', `/campaigns/${c.id}/characters`, { kind: 'enemy', name: 'Ogro', sheet: { ac: 11, hp: { value: 59, max: 59 }, attacks: [{ name: 'Garrote', bonus: '+6', damage: '2d8+4 contundente' }] } }); await add({ characterId: ogre.id, x: 665, y: 455 });
  await call(dm.api, 'POST', C); await call(dm.api, 'PATCH', C, { roll: true }); const st = await call(dm.api, 'GET', `/scenes/${s.id}`), id = (n: string) => st.tokens.find((t: any) => t.name === n).id;
  for (const [n, init] of [['Lía', 60], ['Ogro', 50], ['Emboscada', 40], ['Goblin 1', 30], ['Goblin 2', 20], ['Sildar', 10]]) await call(dm.api, 'PATCH', C, { set: { id: id(n as string), init } });
  await D.addInitScript(() => { (window as any).anim = []; document.addEventListener('animationstart', (e) => { const el = e.target as HTMLElement; if (el.classList.contains('cd')) (window as any).anim.push([el.className, parseFloat(getComputedStyle(el).animationDuration)]); }); });
  await D.goto(`/mesa/${c.id}`); await P.goto(`/mesa/${c.id}`); await expect(who(P)).toContainText('Lía'); await expect(who(D)).toContainText('Lía'); await expect(P.getByText('¡Te toca!')).toBeVisible(); await expect(goal(P)).toHaveCount(0);
  await expect(who(P)).toContainText('18 / 24'); expect(await who(P).locator('img').evaluate((i: HTMLImageElement) => i.decode().then(() => i.naturalWidth))).toBeGreaterThan(0);
  // El jugador: ataques, objetivo y fin del turno. El objetivo lo ve toda la mesa
  if (!wide) await P.getByRole('tab', { name: 'Mi ficha' }).click(); const panel = P.locator('aside'), at = await still(P), dat = await still(D);
  await expect(panel.locator('button.atk')).toHaveAttribute('aria-pressed', 'true'); await expect(panel.getByRole('tab', { name: 'Tiradas' })).toHaveCount(0);
  await panel.getByRole('group', { name: 'Objetivo' }).getByRole('button', { name: 'Goblin 1' }).click(); await expect(goal(D)).toContainText('Goblin 1'); await expect(goal(D)).toContainText('7 / 7'); await expect(goal(P)).toContainText('Goblin 1'); await expect(goal(P)).not.toContainText('7'); await expect(D.locator('svg .tk .aim')).toHaveCount(1);
  for (const p of [D, P]) { // bajo la barra, sin taparla ni salirse, y sin recoger los toques del mapa
    await p.waitForTimeout(450); const bar = await box(p.locator('turn-bar .bar')), a = await box(who(p)), b = await box(goal(p)), stage = await box(p.locator('mesa-board')); expect(a.y).toBeGreaterThanOrEqual(bar.y + bar.height); expect(b.y).toBe(a.y); expect(a.x + a.width).toBeLessThan(b.x); expect(a.y + a.height).toBeLessThanOrEqual(stage.y + stage.height);
    if (wide) { expect(a.width).toBeGreaterThan(180); expect(a.height).toBeGreaterThan(270); } else expect(a.height).toBeLessThan(100);
    expect(await p.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest('mesa-board'), [a.x + a.width / 2, a.y + a.height / 2])).toBe(true);
  }
  await shot(P, info, '370-jugador'); await panel.getByRole('button', { name: 'Atacar' }).click(); await expect(panel.locator('.card')).toHaveCount(0); await skip(P); await skip(D); await expect(goal(P)).toContainText('Goblin 1'); expect(await view(P)).toBe(at); expect(await view(D)).toBe(dat);
  // Puede pasar a la ficha completa, y se recuerda
  await panel.getByRole('radio', { name: 'Completa' }).click(); await expect(panel.getByRole('tab', { name: 'Tiradas' })).toBeVisible(); await P.reload(); await expect(who(P)).toContainText('Lía'); if (!wide) await P.getByRole('tab', { name: 'Mi ficha' }).click(); await expect(panel.getByRole('tab', { name: 'Tiradas' })).toBeVisible(); await panel.getByRole('radio', { name: 'Combate' }).click(); await expect(panel.getByRole('tab', { name: 'Tiradas' })).toHaveCount(0);
  // Termina su turno: paso rápido al siguiente
  const done = panel.getByRole('button', { name: 'Fin del turno' }); await D.evaluate(() => ((window as any).anim = [])); await done.click(); await expect(who(D)).toContainText('Ogro'); await expect(who(P)).toContainText('Ogro'); await expect(goal(P)).toHaveCount(0); await expect(done).toBeDisabled(); await expect(panel.locator('.card')).toHaveCount(0); await expect(D.locator('turn-duel .out')).toHaveCount(0);
  const anim = await D.evaluate(() => (window as any).anim as [string, number][]); expect(anim.map(([k]) => k.split(' ').at(-1)).sort()).toEqual(['in', 'out', 'out']); for (const [, s] of anim) expect(s).toBeLessThan(.5);
  // El DM: todos en su lateral, con la hoja de quien tiene el turno abierta
  if (!wide) await D.getByRole('tab', { name: 'Fichas' }).click(); const F = D.locator('mesa-fighters'); await expect(F.locator('section')).toHaveCount(6); await expect(F.locator('section.on')).toHaveCount(1); await expect(F.locator('section.on .hd')).toContainText(/Ogro.*Su turno/); const now = await still(D);
  await F.locator('button.atk', { hasText: 'Garrote' }).click(); await F.getByRole('group', { name: 'Objetivo' }).getByRole('button', { name: 'Lía' }).click(); await expect(goal(P)).toContainText('Lía'); await D.waitForTimeout(450); await shot(D, info, '371-dm'); await expect(who(P)).not.toContainText('59');
  // La vida de una criatura es la de su ficha del mapa
  await F.locator('section.on').getByRole('button', { name: 'Restar a Vida' }).click(); await expect(who(D)).toContainText('58 / 59');
  await F.locator('.hd', { hasText: 'Goblin 1' }).click(); await expect(F.locator('section.on')).toHaveCount(1); await expect(F.locator('section.on')).toContainText('No tiene hoja'); await F.getByRole('button', { name: 'Estados y ficha del mapa' }).click(); await expect(D.locator('mesa-token-editor h2')).toHaveText('Goblin 1'); await D.getByRole('radio', { name: 'Combate' }).click();
  // Turno de alguien oculto: los jugadores no saben de quién
  await D.locator('turn-bar').getByRole('button', { name: 'Fin del turno' }).click(); await expect(who(D)).toContainText('Emboscada'); await expect(who(P)).toHaveText('Turno del DM'); await expect(who(P).locator('img')).toHaveCount(0); await P.waitForTimeout(450); await shot(P, info, '372-turno-oculto');
  expect(await view(D)).toBe(now); expect(dm.errors).toEqual([]); expect(pl.errors).toEqual([]);
});
