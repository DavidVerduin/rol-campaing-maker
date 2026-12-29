import { expect, Page, test } from '@playwright/test';
import { arc, gauges } from '../src/app/mesa/gauges';
import { shot } from './helpers';
import { table } from './seed';

const bar = (label: string, value: number, max = 10, visible = true) => ({ label, value, max, color: '#d9534a', visible });
/** Parte pintada de un arco, medida en el navegador. */
const drawn = (p: Page, d: string, r: number) => p.evaluate(([d, r]) => { const e = document.createElementNS('http://www.w3.org/2000/svg', 'path'); e.setAttribute('d', d as string); return e.getTotalLength() / (2 * Math.PI * (r as number)); }, [d, r]);

test('el arco es proporcional y el tamaño mínimo se respeta con cualquier zoom', async ({ page }) => {
  for (const f of [.05, .25, .5, .51, .75, 1]) expect(await drawn(page, arc(40, f), 40)).toBeCloseTo(f, 2);
  expect(arc(40, 0)).toBe(''); const at = (v: number, max: number) => gauges({ size: 1, bars: [bar('Vida', v, max)] }, 70, 1).ring!.d;
  expect(at(-5, 10)).toBe(''); expect(at(5, 0)).toBe(''); expect(at(15, 10)).toBe(at(10, 10)); // vida negativa, sin máximo o por encima
  for (const k of [.1, .27, 1, 4]) for (const size of [.5, 1, 2, 4]) {
    const q = gauges({ size, bars: [bar('Vida', 12, 24), bar('Maná', 4), bar('Ki', 1), bar('Furia', 2), bar('Suerte', 3)] }, 70, k);
    expect(q.ring!.w * k).toBeGreaterThanOrEqual(3); expect(q.dots).toHaveLength(4); for (const d of q.dots) expect(d.r * k).toBeGreaterThanOrEqual(4.5);
    if (q.ring!.num) { expect(q.ring!.num.size * k).toBeGreaterThanOrEqual(12); expect(q.ring!.num.w).toBeLessThanOrEqual(q.out * 2); }
  }
  // La vida va siempre en el anillo, esté donde esté; sin vida no hay anillo que se confunda con ella
  expect(gauges({ size: 1, bars: [bar('Maná', 4), bar('Vida', 1)] }, 70, 1).ring!.label).toBe('Vida'); expect(gauges({ size: 1, bars: [bar('Maná', 4)] }, 70, 1).ring).toBeNull();
});

test('contadores circulares en la mesa', async ({ browser }, info) => {
  const { dm, pl, c, add } = await table(browser, info); const D = dm.page, P = pl.page;
  await add({ kind: 'enemy', name: 'Jefe', size: 2, x: 700, y: 700, bars: [bar('Vida', 40, 120), { ...bar('Maná', 9, 10), color: '#4c8fd0' }, { ...bar('Legendaria', 2, 3), color: '#d09a35' }, bar('Guarida', 1, 2, false), bar('Reacción', 0, 1)] }); await add({ kind: 'npc', name: 'Muerto', x: 455, y: 735, bars: [bar('Vida', 0)] });
  await D.goto(`/mesa/${c.id}`); await P.goto(`/mesa/${c.id}`); await expect(D.locator('svg .tk')).toHaveCount(7); await expect(P.locator('svg .tk')).toHaveCount(6);
  const titles = (p: Page, n: string) => p.locator(`svg .tk[aria-label="${n}"] .ct title`).allTextContents();
  expect(await titles(D, 'Lía')).toEqual(['Vida: 18/24', 'Maná: 4/6']); expect(await titles(D, 'Jefe')).toHaveLength(5); expect(await titles(P, 'Jefe')).toHaveLength(4); expect(await titles(P, 'Goblin 1')).toEqual([]); // lo privado no llega al jugador
  await expect(D.locator('svg .tk[aria-label="Goblin 1"] .ct.sec')).toHaveCount(1); await expect(D.locator('svg .tk[aria-label="Lía"] .ct.sec')).toHaveCount(0);
  await P.waitForTimeout(300); await shot(D, info, '210-contadores-dm'); await shot(P, info, '211-contadores-jugador');
  const nums = P.locator('svg .tk[aria-label="Lía"] .bt'); if (info.project.name === 'movil') await expect(nums).toHaveCount(0); // no cabe: se oculta
  await P.getByRole('button', { name: 'Buscar mi ficha' }).click(); await expect(nums).toHaveText(['18/24', '4']); await P.waitForTimeout(300); await shot(P, info, '212-contadores-cerca');
  expect(dm.errors).toEqual([]); expect(pl.errors).toEqual([]);
});
