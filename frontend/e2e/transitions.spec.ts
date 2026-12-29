import { expect, Page, test } from '@playwright/test';
import { call, newUser } from './helpers';

/** Anota cada transición entre páginas: sentido, animaciones y si la pantalla llega a quedarse vacía. */
const spy = (p: Page) => p.addInitScript(() => {
  const w = window as any, real = document.startViewTransition?.bind(document); w.log = []; if (!real) return;
  document.startViewTransition = ((f: any) => { const t = real(f), e: any = { t0: performance.now() }; t.ready.then(() => { e.nav = document.documentElement.dataset['nav']; e.anims = document.getAnimations().filter((a: any) => a.effect?.pseudoElement?.startsWith('::view-transition')).map((a: any) => [a.effect.pseudoElement, a.effect.getComputedTiming().endTime]); e.page = [...document.querySelectorAll('router-outlet ~ *')].map((x) => x.tagName + ':' + (x.textContent ?? '').trim().slice(0, 40)); e.empty = !document.querySelector('router-outlet + *')?.textContent?.trim(); w.log.push(e); }, () => { w.log.push({ skipped: true }); }); return t; }) as any;
});
const log = (p: Page) => p.evaluate(() => (window as any).log as { nav?: string; anims?: [string, number][]; empty?: boolean; skipped?: boolean }[]);

test('pasar de una pantalla a otra es una transición corta, con sentido, y deja tocar enseguida', async ({ browser }, info) => {
  const { page: p, api, errors } = await newUser(browser, info, 'Marta'); const c = await call(api, 'POST', '/campaigns', { name: 'La mina perdida' }); await call(api, 'POST', `/campaigns/${c.id}/scenes`, { name: 'La cripta' });
  await spy(p); await p.goto('/'); expect(await log(p)).toEqual([]); // la primera carga no anima nada
  await p.getByText('La mina perdida').click(); await expect.poll(async () => (await log(p)).length).toBe(1);
  await p.getByRole('tab', { name: 'Personajes' }).click(); await expect(p).toHaveURL(/tab=personajes/); await p.waitForTimeout(300); expect((await log(p)).filter((x) => !x.skipped)).toHaveLength(1); // cambiar de pestaña no es cambiar de página
  await p.getByRole('link', { name: 'Abrir mesa' }).click(); await expect(p.locator('mesa-board')).toBeVisible(); await p.getByRole('link', { name: 'Salir de la mesa' }).click(); await expect(p.getByRole('tab', { name: 'Escenarios' })).toBeVisible(); await p.goBack(); await expect(p.locator('mesa-board')).toBeVisible();
  const l = (await log(p)).filter((x) => !x.skipped); expect(l.map((x) => x.nav)).toEqual(['in', 'in', 'out', 'in']);
  for (const t of l) { expect(t.empty, JSON.stringify(t)).toBe(false); expect(t.anims!.length).toBeGreaterThan(1); for (const [, end] of t.anims!) expect(end).toBeLessThanOrEqual(300); }
  // Durante la transición la pantalla nueva ya responde
  await p.goto('/'); const slow = await p.addStyleTag({ content: '::view-transition-old(root),::view-transition-new(root){animation-duration:4s!important}' });
  await p.getByText('La mina perdida').click(); const tab = p.getByRole('tab', { name: 'Jugadores' }); await tab.waitFor(); const b = (await tab.boundingBox())!; await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await expect(p.getByText('Invitar jugadores')).toBeVisible({ timeout: 2500 }); expect(slow).toBeTruthy();
  // …y si lo primero es un arrastre, tampoco se pierde
  await p.getByRole('link', { name: 'Abrir mesa' }).click(); const map = p.locator('mesa-board svg.map rect').first(); await map.waitFor(); const spot = () => map.evaluate((e) => e.getBoundingClientRect().x); expect((await log(p)).at(-1)!.nav).toBeTruthy();
  const x0 = await spot(), m = (await p.locator('mesa-board').boundingBox())!; await p.mouse.move(m.x + m.width / 2, m.y + m.height / 2); await p.mouse.down(); await p.mouse.move(m.x + m.width / 2 + 60, m.y + m.height / 2, { steps: 4 }); await p.mouse.up(); expect(await spot() - x0).toBeCloseTo(60, 0);
  expect(errors).toEqual([]);
});

test('con «reducir movimiento» no hay animación', async ({ browser }, info) => {
  const { page: p, api } = await newUser(browser, info, 'Marta'); await call(api, 'POST', '/campaigns', { name: 'La mina perdida' }); await p.emulateMedia({ reducedMotion: 'reduce' }); await spy(p);
  await p.goto('/'); await p.getByText('La mina perdida').click(); await expect(p.getByRole('tab', { name: 'Escenarios' })).toBeVisible(); await p.waitForTimeout(200);
  expect((await log(p)).every((x) => x.skipped)).toBe(true); expect(await p.evaluate(() => Math.max(0, ...document.getAnimations().map((a) => +a.effect!.getComputedTiming().endTime!)))).toBeLessThan(1);
});
