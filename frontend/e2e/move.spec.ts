import { expect, Page, test } from '@playwright/test';
import { call, shot } from './helpers';
import { at, table } from './seed';

const go = (p: Page) => p.locator('mesa-board .dist.go'), zoom = async (p: Page) => +(await p.locator('mesa-board svg.top > g').getAttribute('transform'))!.match(/scale\(([\d.]+)/)![1];
/** Arrastra sin soltar: `dx` y `dy` en píxeles del mapa. */
const hold = async (p: Page, name: string, dx: number, dy: number) => { const a = await at(p, name), k = await zoom(p); await p.mouse.move(a.x, a.y); await p.mouse.down(); for (let i = 1; i <= 6; i++) await p.mouse.move(a.x + (dx * k * i) / 6, a.y + (dy * k * i) / 6); return { a, b: { x: a.x + dx * k, y: a.y + dy * k } }; };

test('al mover una ficha se ve una flecha con los metros, también en el resto de la mesa', async ({ browser }, info) => {
  const { dm, pl, c, s } = await table(browser, info); const D = dm.page, P = pl.page;
  await D.goto(`/mesa/${c.id}`); await P.goto(`/mesa/${c.id}`); await expect(D.locator('svg .tk')).toHaveCount(5); await expect(P.locator('svg .tk')).toHaveCount(4); await D.waitForTimeout(300);
  for (const type of ['square', 'hex', 'none']) {
    await call(dm.api, 'PATCH', `/scenes/${s.id}`, { grid: { type } }); await D.waitForTimeout(300);
    const was = await at(P, 'Goblin 1'), { a, b } = await hold(D, 'Goblin 1', -210, 140); await expect(go(D)).toHaveCount(1); const text = (await go(D).textContent())!; expect(text).toMatch(type === 'none' ? /^\d+(,\d)? m$/ : /^\d+(,\d)? m · \d casillas$/);
    await expect(go(P)).toHaveText(text); await expect(P.locator('[data-move]')).toHaveCount(1); // la mesa ve lo mismo mientras dura
    if (type === 'square') { expect(text).toBe('4,5 m · 3 casillas'); await shot(D, info, '220-flecha-dm'); await shot(P, info, '221-flecha-jugador'); const t = (await go(D).boundingBox())!; expect(t.y + t.height).toBeLessThan(b.y - 20); } // el dedo no lo tapa
    // Abandonar el arrastre la quita para todos y la ficha no se mueve
    await D.locator('mesa-board svg.top').dispatchEvent('pointercancel', { pointerId: 1 }); await expect(go(D)).toHaveCount(0); await expect(go(P)).toHaveCount(0); await D.mouse.up(); await D.waitForTimeout(250); expect(Math.abs((await at(D, 'Goblin 1')).x - a.x)).toBeLessThan(2); expect(Math.abs((await at(P, 'Goblin 1')).x - was.x)).toBeLessThan(2);
    // Medir entre los mismos puntos da lo mismo
    await D.getByRole('button', { name: 'Medir' }).click(); await D.mouse.move(a.x, a.y); await D.mouse.down(); await D.mouse.move(b.x, b.y, { steps: 4 }); const m = (await D.locator('mesa-board .dist').textContent())!; await D.mouse.up(); await D.getByRole('button', { name: 'Medir' }).click();
    if (type === 'none') expect(Math.abs(parseFloat(m.replace(',', '.')) - parseFloat(text.replace(',', '.')))).toBeLessThan(1.6); else expect(m).toBe(text);
  }
  // Al soltar desaparece; sin salir de la casilla no hay flecha
  await call(dm.api, 'PATCH', `/scenes/${s.id}`, { grid: { type: 'square' } }); await D.waitForTimeout(300);
  await hold(P, 'Lía', 140, 0); await expect(go(P)).toHaveText('3 m · 2 casillas'); await expect(go(D)).toHaveText('3 m · 2 casillas'); await P.mouse.up(); await expect(go(P)).toHaveCount(0); await expect(go(D)).toHaveCount(0);
  await hold(D, 'Sildar', 28, 0); await expect(go(D)).toHaveCount(0); await D.mouse.up();
  // Lo oculto no se delata
  await hold(D, 'Emboscada', 140, 0); await expect(go(D)).toHaveCount(1); await P.waitForTimeout(300); await expect(go(P)).toHaveCount(0); await D.mouse.up();
  expect(dm.errors).toEqual([]); expect(pl.errors).toEqual([]);
});
