import { expect as base, Page, test } from '@playwright/test';
import { call, shot } from './helpers';
import { table } from './seed';

const expect = base.configure({ timeout: 20_000 }); // con los dados rodando, este navegador va a tirones
const say = (p: Page) => p.getByRole('status', { name: 'Ataque' }), at = (p: Page, k: string) => p.locator(`strike-stage .say[data-at="${k}"]`);
/** Apunta en la página cada paso con la vida que se está enseñando: los pasos duran décimas. */
const watch = (p: Page) => p.addInitScript(() => {
  const w = window as any; w.log = []; let was = '';
  new MutationObserver(() => {
    const s = document.querySelector<HTMLElement>('strike-stage .say'), life = (q: string) => /(\d+) \/ \d+/.exec(document.querySelector(q)?.textContent ?? '')?.[1] ?? '';
    const x = { at: s?.dataset['at'] ?? '', n: /(\d) de \d/.exec(s?.querySelector('.a')?.textContent ?? '')?.[1] ?? '1', duel: life('turn-bar turn-duel .to .cd:not(.out)'), sheet: life('sheet-view .hp'), log: document.querySelectorAll('dice-tray .hits, dice-tray li').length, v: s?.querySelector('.v')?.textContent ?? '' }, k = JSON.stringify(x);
    if (k !== was) { was = k; w.log.push({ ...x, t: performance.now() }); }
  }).observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
});
type Seen = { at: string; n: string; duel: string; sheet: string; v: string; t: number };
const seen = (p: Page) => p.evaluate(() => (window as any).log as Seen[]), wipe = (p: Page) => p.evaluate(() => { (window as any).log = []; });

test('combate fácil: el ataque se cuenta por pasos y la vida no se adelanta', async ({ browser }, info) => {
  test.setTimeout(150_000); const { dm, pl, c, s, pc, add } = await table(browser, info, true), D = dm.page, P = pl.page, C = `/scenes/${s.id}/combat`, wide = info.project.name === 'pc', wire: string[] = [], sure = { bonus: '+90', damage: '1d4+1 cortante' };
  const ogre = await call(dm.api, 'POST', `/campaigns/${c.id}/characters`, { kind: 'enemy', name: 'Ogro', sheet: { ac: 11, multi: 2, hp: { value: 59, max: 59 }, attacks: [{ name: 'Garrote', ...sure, times: 2 }] } }); await add({ characterId: ogre.id, x: 665, y: 455 });
  await call(pl.api, 'PATCH', `/characters/${pc.id}`, { sheet: { hp: { value: 24, max: 24, temp: 0 }, attacks: [{ name: 'Estoque', ...sure }] } });
  await call(dm.api, 'POST', C); await call(dm.api, 'PATCH', C, { roll: true }); const st = await call(dm.api, 'GET', `/scenes/${s.id}`), id = (n: string) => st.tokens.find((t: any) => t.name === n).id; for (const [n, init] of [['Ogro', 60], ['Lía', 50]]) await call(dm.api, 'PATCH', C, { set: { id: id(n as string), init } });
  P.on('websocket', (w) => w.on('framereceived', (f) => { if (/"t":"roll/.test(`${f.payload}`)) wire.push(`${f.payload}`); })); await watch(P); await D.emulateMedia({ reducedMotion: 'reduce' }); await D.goto(`/mesa/${c.id}`); await P.goto(`/mesa/${c.id}`); await expect(P.locator('turn-duel')).toContainText('Ogro'); if (!wide) await D.getByRole('tab', { name: 'Fichas' }).click();
  // El ogro golpea dos veces a Lía. Si sale un 1 natural, repite
  const swing = async () => { await D.locator('mesa-fighters button.atk', { hasText: 'Garrote' }).click(); const g = D.locator('mesa-fighters').getByRole('group', { name: 'Objetivo' }).getByRole('button', { name: 'Lía' }); if ((await g.getAttribute('aria-pressed')) !== 'true') await g.click(); await D.locator('mesa-fighters').getByRole('button', { name: 'Atacar' }).click(); }, hp = async () => (await call(pl.api, 'GET', `/characters/${pc.id}`)).sheet.hp.value;
  let from = 24, l: Seen[] = []; for (;;) {
    from = await hp(); await wipe(P); const cap = at(D, 'lost').first().waitFor({ timeout: 9000 }).then(() => shot(D, info, '384-dano-dm')).catch(() => {}); await swing(); await expect(say(P)).toBeVisible(); await expect(say(D)).toBeVisible(); await at(P, 'said').first().waitFor(); await shot(P, info, '380-acierta'); await at(P, 'lost').first().waitFor({ timeout: 6000 }).catch(() => {}); await shot(P, info, '381-dano');
    await cap; await expect(say(P)).toHaveCount(0); l = await seen(P); if (!l.some((x) => /Pifia/.test(x.v))) break; await expect(say(D)).toHaveCount(0);
  }
  const steps = l.filter((x) => x.at).map((x) => `${x.n}${x.at}`).filter((x, i, a) => x !== a[i - 1]); expect(steps).toEqual(['1roll', '1said', '1hurt', '1lost', '2roll', '2said', '2hurt', '2lost']);
  // La vida baja al contar el daño de cada golpe, ni antes ni de una vez
  const to = await hp(), n1 = +/\d+/.exec(l.find((x) => x.n === '1' && x.at === 'lost')!.v)![0], life = (n: string, k: string[]) => [...new Set(l.filter((x) => x.n === n && k.includes(x.at) && x.duel).map((x) => +x.duel))]; const early = ['roll', 'said', 'hurt'];
  expect(life('1', early)).toEqual([from]); expect(life('2', early)).toEqual([from - n1]); expect(+l.findLast((x) => x.duel)!.duel).toBe(to); if (wide) expect([...new Set(l.filter((x) => x.sheet).map((x) => +x.sheet))]).toEqual([from, from - n1, to]);
  const t0 = l.find((x) => x.n === '2')!.t, ms = l.find((x) => x.t > t0 && !x.at)!.t - t0; console.log('ataque', Math.round(ms)); expect(ms, 'un ataque dura menos de cinco segundos').toBeLessThan(process.env['CI'] ? 7000 : 5000); // el segundo: en el primero hay capturas
  // Turno de Lía. Un toque lo salta y queda el resultado final
  await expect(say(D)).toHaveCount(0); await D.locator('turn-bar').getByRole('button', { name: 'Fin del turno' }).click(); if (!wide) await P.getByRole('tab', { name: 'Mi ficha' }).click(); const panel = P.locator('aside'), aim = async (n: string) => { const card = panel.getByRole('group', { name: 'Objetivo' }); if (!(await card.isVisible())) await panel.locator('button.atk').click(); const g = card.getByRole('button', { name: n, exact: true }); if ((await g.getAttribute('aria-pressed')) !== 'true') await g.click(); await panel.getByRole('button', { name: 'Atacar' }).click(); };
  await aim('Ogro'); await expect(say(P)).toBeVisible(); await P.locator('strike-stage').click({ position: { x: 150, y: wide ? 700 : 500 } }); await expect(say(P)).toHaveCount(0); await expect(P.locator('dice-stage .r').last()).toContainText('Ogro'); await expect(say(D)).toHaveCount(0);
  // Sin CA conocida espera al DM, y entonces sigue en las dos pantallas
  for (;;) { await aim('Goblin 1'); await expect(say(P)).toBeVisible(); const r = await Promise.race([at(P, 'ask').waitFor({ timeout: 20000 }).then(() => 'ask'), at(P, 'lost').waitFor({ timeout: 20000 }).then(() => 'crit'), P.locator('strike-stage .fumble').waitFor({ timeout: 20000 }).then(() => 'pifia')]); if (r === 'ask') break; await expect(say(P)).toHaveCount(0); await expect(say(D)).toHaveCount(0); await call(dm.api, 'PATCH', `/tokens/${id('Goblin 1')}`, { bars: st.tokens.find((t: any) => t.name === 'Goblin 1').bars }); }
  await expect(P.getByText('Lo decide el DM')).toBeVisible(); await expect(P.getByRole('button', { name: 'Acierta' })).toHaveCount(0); await expect(at(D, 'ask')).toBeVisible(); await shot(D, info, '382-dm-decide'); await expect(D.locator('turn-bar turn-duel .to')).toContainText('7 / 7');
  await D.getByRole('button', { name: 'Acierta' }).click(); await at(P, 'lost').waitFor(); await expect(say(D)).toHaveCount(0); await expect(D.locator('turn-bar turn-duel .to')).not.toContainText('7 / 7'); await expect(D.getByRole('region', { name: 'Daño pendiente' })).toHaveCount(0);
  // Quien recarga a mitad ve ya el resultado
  await expect(say(P)).toHaveCount(0); await D.getByRole('button', { name: /^Relanzar/ }).click(); await expect(say(P)).toBeVisible(); await P.reload(); await expect(P.locator('turn-duel')).toContainText('Lía'); await expect(say(P)).toHaveCount(0);
  expect(wire.length).toBeGreaterThan(2); expect(/"(ac|took|life|seen)":/.test(wire.join())).toBe(false); expect(dm.errors).toEqual([]); expect(pl.errors).toEqual([]);
});

test('con «reducir movimiento» salen los mismos pasos, sin animación', async ({ browser }, info) => {
  const { dm, pl, c, s, pc, add } = await table(browser, info, true), D = dm.page, P = pl.page, C = `/scenes/${s.id}/combat`; await P.emulateMedia({ reducedMotion: 'reduce' }); await watch(P);
  const ogre = await call(dm.api, 'POST', `/campaigns/${c.id}/characters`, { kind: 'enemy', name: 'Ogro', sheet: { ac: 11, hp: { value: 59, max: 59 }, attacks: [{ name: 'Garrote', bonus: '+90', damage: '2d8+4' }] } }); const og = await add({ characterId: ogre.id, x: 665, y: 455 }); await call(dm.api, 'POST', C); await call(dm.api, 'PATCH', C, { roll: true }); await call(dm.api, 'PATCH', C, { set: { id: og.id, init: -10 } });
  const lia = (await call(dm.api, 'GET', `/scenes/${s.id}`)).tokens.find((t: any) => t.characterId === pc.id); await call(dm.api, 'PATCH', C, { set: { id: lia.id, init: 60 } }); await call(pl.api, 'PATCH', `/characters/${pc.id}`, { sheet: { attacks: [{ name: 'Estoque', bonus: '-90', damage: '1d4' }] } }); await P.goto(`/mesa/${c.id}`); await expect(P.getByText('¡Te toca!')).toBeVisible();
  if (info.project.name !== 'pc') await P.getByRole('tab', { name: 'Mi ficha' }).click(); await P.locator('aside').getByRole('group', { name: 'Objetivo' }).getByRole('button', { name: 'Ogro' }).click(); let l: Seen[] = [];
  for (;;) { await wipe(P); if (!(await P.getByRole('button', { name: 'Atacar' }).isVisible())) await P.locator('aside button.atk').click(); await P.getByRole('button', { name: 'Atacar' }).click(); await expect(say(P)).toBeVisible(); await expect(P.locator('strike-stage .fd i')).toHaveCount(1); await at(P, 'said').waitFor(); if (await P.locator('strike-stage .miss').count()) await shot(P, info, '383-sin-animacion'); await expect(say(P)).toHaveCount(0); l = await seen(P); if (l.some((x) => /^Falla/.test(x.v))) break; }
  expect(l.filter((x) => x.at).map((x) => x.at).filter((x, i, a) => x !== a[i - 1])).toEqual(['roll', 'said']); expect(pl.errors).toEqual([]); void D;
});
