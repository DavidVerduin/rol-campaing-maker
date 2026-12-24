import { expect, test } from '@playwright/test';
import { call, newUser, shot } from './helpers';

test('visión: muros, puertas, antorcha y memoria', async ({ browser }, info) => {
  const dm = await newUser(browser, info, 'Marta'), pl = await newUser(browser, info, 'Luis'), D = dm.page, P = pl.page;
  const c = await call(dm.api, 'POST', '/campaigns', { name: 'La mina perdida' }); await call(pl.api, 'POST', `/invites/${c.inviteCode}`);
  const s = await call(dm.api, 'POST', `/campaigns/${c.id}/scenes`, { name: 'Cripta', light: { on: true, dark: true } });
  let cells = ''; for (let y = 0; y < 14; y++) for (let x = 0; x < 20; x++) cells += y > 0 && y < 13 && x > 0 && x < 19 ? 's' : '.'; const edges: Record<string, string> = {}; for (let y = 1; y < 13; y++) edges[`v:10:${y}`] = 'wall'; edges['v:10:6'] = 'door';
  const design = { cell: 70, cols: 20, rows: 14, cells, edges, objects: [{ t: 'columna', x: 5, y: 4 }, { t: 'brasero', x: 15, y: 10 }, { t: 'trono', x: 17.5, y: 6.5, r: 90 }] }; await call(dm.api, 'PUT', `/scenes/${s.id}/design`, { design });
  const pc = await call(pl.api, 'POST', `/campaigns/${c.id}/characters`, { name: 'Lía', sheet: {} }); await call(dm.api, 'POST', `/scenes/${s.id}/tokens`, { characterId: pc.id, x: 455, y: 455 }); await call(dm.api, 'POST', `/scenes/${s.id}/tokens`, { kind: 'enemy', name: 'Orco', x: 1015, y: 525 });
  await D.goto(`/mesa/${c.id}`); await P.goto(`/mesa/${c.id}`); await expect(P.locator('svg .tk')).toHaveCount(1); await expect(D.locator('svg .tk')).toHaveCount(2);
  /** Opacidad de la sombra en el centro de una casilla. */
  const shade = (x: number, y: number) => P.evaluate(([x, y]) => { const f = document.querySelector<HTMLCanvasElement>('canvas.fog')!, a = document.querySelector('canvas.art')!.getBoundingClientRect(), b = f.getBoundingClientRect(), k = f.width / b.width; return f.getContext('2d')!.getImageData((a.left - b.left + (a.width * (x + 0.5)) / 20) * k, (a.top - b.top + (a.height * (y + 0.5)) / 14) * k, 1, 1).data[3]; }, [x, y]);
  await expect.poll(() => shade(2, 3)).toBeGreaterThan(240); await P.getByRole('button', { name: 'Antorcha' }).click(); await expect.poll(() => shade(4, 6)).toBeLessThan(110); await P.waitForTimeout(300); await shot(P, info, '120-antorcha'); await shot(D, info, '121-dm-oscuras');
  expect(await shade(12, 6)).toBeGreaterThan(240);
  await call(dm.api, 'PUT', `/scenes/${s.id}/design`, { design: { ...design, edges: { ...edges, 'v:10:6': 'open' } } }); await expect(P.locator('svg .tk')).toHaveCount(2); await P.waitForTimeout(300); await shot(P, info, '122-puerta-abierta');
  // Se apaga la antorcha: lo explorado queda en penumbra, también tras recargar
  await P.getByRole('button', { name: 'Antorcha' }).click(); await expect.poll(() => shade(4, 6)).toBeGreaterThan(110); expect(await shade(4, 6)).toBeLessThan(230); await P.waitForTimeout(900); await P.reload(); await expect(P.locator('canvas.art')).toBeVisible(); await expect.poll(() => shade(1, 12)).toBeGreaterThan(200); await expect.poll(() => shade(4, 6)).toBeLessThan(230);
  await D.getByRole('tab', { name: 'Escenario' }).click();
  await D.getByRole('radio', { name: 'Su vista' }).click(); await expect.poll(() => shade(2, 3)).toBeLessThan(20); await expect(P.locator('svg .tk')).toHaveCount(2); await shot(D, info, '123-opciones'); await P.waitForTimeout(200); await shot(P, info, '124-de-dia');
  await D.getByRole('radio', { name: 'Todo' }).click(); await expect.poll(() => shade(19, 13)).toBe(0); expect(dm.errors).toEqual([]); expect(pl.errors).toEqual([]);
});
