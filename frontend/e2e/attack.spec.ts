import { expect, Page, test } from '@playwright/test';
import { BESTIARY } from '../src/app/sheet/bestiary';
import { call, shot } from './helpers';
import { at, table } from './seed';

const sure = { bonus: '+90', damage: '1d6+2 cortante' }; // con +90 solo falla con un 1 natural
const open = async (p: Page, attack: string) => { await p.getByRole('tab', { name: 'Combate' }).click(); await p.locator('button.atk', { hasText: attack }).click(); };
const last = (p: Page) => p.locator('dice-stage .r').last();
const life = async (p: Page, sid: string, name: string) => (await call(p.request, 'GET', `/scenes/${sid}`)).tokens.find((t: any) => t.name === name).bars[0].value;

test('atacar a un objetivo: el jugador ve si acierta y el DM resta el daño', async ({ browser }, info) => {
  const { dm, pl, c, s, pc } = await table(browser, info), D = dm.page, P = pl.page, wire: string[] = [];
  await call(pl.api, 'PATCH', `/characters/${pc.id}`, { sheet: { attacks: [{ name: 'Estoque', ...sure }, { name: 'Curar', bonus: '', damage: '1d8' }] } });
  P.on('websocket', (w) => w.on('framereceived', (f) => { if (/"t":"roll/.test(`${f.payload}`)) wire.push(`${f.payload}`); }));
  await D.goto(`/mesa/${c.id}`); await P.goto(`/mesa/${c.id}`); await expect(P.locator('svg .tk')).toHaveCount(4); await expect(D.locator('svg .tk')).toHaveCount(5);
  if (!(await P.locator('sheet-view').isVisible())) await P.locator('aside nav').last().getByRole('tab', { name: 'Mi ficha' }).click();
  // Sin objetivo, o sin bono, sigue como siempre
  await open(P, 'Curar'); await expect(P.locator('aim-card')).toHaveCount(0); await open(P, 'Estoque'); await expect(P.getByRole('button', { name: 'Daño crítico' })).toBeVisible();
  // El objetivo se elige en la lista o tocando su ficha, y queda marcado en el tablero
  const goal = P.getByRole('group', { name: 'Objetivo' }); await expect(goal.getByRole('button').first()).toHaveText(/Goblin/); await expect(goal.getByRole('button', { name: /Emboscada|Lía/ })).toHaveCount(0);
  await P.getByRole('button', { name: 'Ver todo el escenario' }).click(); const g = await at(P, 'Goblin 2'); await P.mouse.click(g.x, g.y); await expect(goal.getByRole('button', { name: 'Goblin 2' })).toHaveAttribute('aria-pressed', 'true'); await expect(P.locator('.oc')).toHaveCount(0); await expect(P.locator('svg .tk .aim')).toHaveCount(1);
  await expect(P.getByRole('button', { name: 'Daño crítico' })).toHaveCount(0); await goal.getByRole('button', { name: 'Goblin 1' }).click(); await shot(P, info, '130-objetivo');
  await P.getByRole('button', { name: 'Atacar' }).click(); await expect(last(P)).toContainText('Goblin 1'); await expect(P.locator('svg .tk .aim')).toHaveCount(0);
  // El objetivo de antes ya está elegido: abrir y atacar
  for (let i = 0; i < 4 && (await last(P).textContent())!.includes('Pifia'); i++) { await open(P, 'Estoque'); await P.getByRole('button', { name: 'Atacar' }).click(); await P.waitForTimeout(2500); }
  await expect(last(P)).toContainText(/Lo decide el DM|Crítico/); await shot(P, info, '131-jugador'); // el goblin de prueba no tiene hoja ni CA
  const bar = D.getByRole('region', { name: 'Daño pendiente' }); await expect(bar).toContainText('Goblin 1'); await D.waitForTimeout(300); await shot(D, info, '132-dm-pendiente'); expect(await life(D, s.id, 'Goblin 1')).toBe(7);
  const asked = (await bar.textContent())!.includes('¿'); await bar.getByRole('button', { name: /^Restar \d+ a Goblin 1/ }).click(); await expect(bar.getByRole('button', { name: 'Deshacer' })).toBeVisible(); await expect.poll(() => life(D, s.id, 'Goblin 1')).toBeLessThan(5);
  if (asked) await expect(last(P)).toContainText('Acierta'); await shot(D, info, '133-dm-aplicado');
  await bar.getByRole('button', { name: 'Deshacer' }).click(); await expect.poll(() => life(D, s.id, 'Goblin 1')).toBe(7); await bar.getByRole('button', { name: /No acierta|No restar/ }).click(); await expect(bar).toContainText(/falla|sin restar/);
  // Y desde el registro, cuando el aviso ya se ha ido
  await D.getByRole('tab', { name: 'Dados' }).click(); await D.locator('dice-tray').getByRole('button', { name: /^Deshacer: Goblin 1/ }).first().click(); await expect(D.locator('dice-tray').getByRole('button', { name: /^Restar \d+ a Goblin 1/ }).first()).toBeVisible();
  expect(wire.length).toBeGreaterThan(1); for (const w of wire) expect(w).not.toMatch(/"(ac|tid|life|took|seen)":/);
  expect(dm.errors).toEqual([]); expect(pl.errors).toEqual([]);
});

test('ataque múltiple: se reparte entre objetivos y se aplica de una vez', async ({ browser }, info) => {
  const { dm, pl, c, s, pc } = await table(browser, info), D = dm.page, P = pl.page, troll = BESTIARY.find((b) => b.name === 'Trol')!;
  await call(pl.api, 'PATCH', `/characters/${pc.id}`, { sheet: { hp: { value: 90, max: 90 } } });
  const sheet = { ...troll.sheet, attacks: troll.sheet.attacks!.map((a) => ({ ...a, bonus: '+90' })) }, t = await call(dm.api, 'POST', `/campaigns/${c.id}/characters`, { kind: 'enemy', name: 'Trol', portraitId: troll.icon, sheet });
  await call(dm.api, 'POST', `/scenes/${s.id}/tokens`, { characterId: t.id, size: 2, x: 560, y: 420 }); await call(dm.api, 'POST', `/scenes/${s.id}/tokens`, { characterId: (await call(dm.api, 'POST', `/campaigns/${c.id}/characters`, { kind: 'npc', name: 'Guardia', sheet: { ac: 12, hp: { value: 40, max: 40 } } })).id, x: 245, y: 245 });
  await D.goto(`/mesa/${c.id}`); await P.goto(`/mesa/${c.id}`); await expect(D.locator('svg .tk')).toHaveCount(7); await expect(P.locator('svg .tk')).toHaveCount(6);
  const q = await at(D, 'Trol'); await D.mouse.click(q.x, q.y); await D.getByRole('button', { name: 'Ver hoja' }).click(); await open(D, 'Garra');
  const goal = D.getByRole('group', { name: 'Objetivo' }); await expect(goal.getByRole('button').first()).toHaveText(/Lía/); await expect(goal.getByRole('button', { name: 'Trol' })).toHaveCount(0); await goal.getByRole('button', { name: 'Lía' }).click();
  await expect(D.locator('aim-card')).toContainText('3 ataques: Mordisco, Garra ×2'); await D.getByRole('button', { name: 'Repartir' }).click(); await D.getByLabel('Objetivo del ataque 3').selectOption({ label: 'Guardia' }); await expect(D.locator('svg .tk .aim')).toHaveCount(2);
  await D.getByLabel('Objetivo del ataque 3').scrollIntoViewIfNeeded(); await shot(D, info, '134-repartir'); await D.getByRole('button', { name: 'Atacar' }).click();
  await expect(last(P)).toContainText('Mordisco → Lía'); await expect(last(P)).toContainText('Garra → Guardia'); await D.waitForTimeout(400); await shot(P, info, '135-multiple-jugador'); await shot(D, info, '136-multiple-dm');
  const bar = D.getByRole('region', { name: 'Daño pendiente' }), all = bar.getByRole('button', { name: 'Aplicar todo' }), n = await bar.locator('li').count(); expect(n).toBeGreaterThan(0);
  if (await all.isVisible()) await all.click(); else await bar.getByRole('button', { name: /^Restar/ }).click();
  await expect(bar.getByRole('button', { name: 'Deshacer' })).toHaveCount(n); const lia = async () => (await call(pl.api, 'GET', `/characters/${pc.id}`)).sheet.hp.value, hurt = (await bar.locator('li').allTextContents()).filter((x) => x.includes('Lía')).reduce((a, x) => a + +/−(\d+)/.exec(x)![1], 0); expect(await lia()).toBe(90 - hurt);
  expect(dm.errors).toEqual([]); expect(pl.errors).toEqual([]);
});

test('los ataques por acción se ponen en la hoja', async ({ browser }, info) => {
  const { dm, pl, c, pc } = await table(browser, info), P = pl.page; await call(pl.api, 'PATCH', `/characters/${pc.id}`, { sheet: { attacks: [{ name: 'Estoque', ...sure }] } });
  await P.goto(`/personaje/${pc.id}?editar=1`); const n = P.getByLabel('Ataques por acción'); await expect(n).toHaveValue('1'); await expect(P.getByLabel(/^Veces de/)).toHaveCount(0);
  await n.fill('0'); await n.blur(); await expect(n).toHaveValue('1'); await n.fill('2'); await n.blur(); await expect(P.getByLabel('Veces de Estoque en cada acción')).toBeVisible(); await n.scrollIntoViewIfNeeded(); await shot(P, info, '137-hoja');
  await expect.poll(async () => (await call(pl.api, 'GET', `/characters/${pc.id}`)).sheet.multi).toBe(2);
  await P.goto(`/mesa/${c.id}`); if (!(await P.locator('sheet-view').isVisible())) await P.locator('aside nav').last().getByRole('tab', { name: 'Mi ficha' }).click();
  await open(P, 'Estoque'); await P.getByRole('group', { name: 'Objetivo' }).getByRole('button', { name: 'Goblin 1' }).click(); await expect(P.locator('aim-card')).toContainText('2 ataques: Estoque ×2');
  await P.getByRole('button', { name: 'Atacar' }).click(); await expect(last(P).locator('.h')).toHaveCount(2); expect(dm.errors).toEqual([]); expect(pl.errors).toEqual([]);
});
