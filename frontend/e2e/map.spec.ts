import { expect, Page, test } from '@playwright/test';
import { call, newUser, shot } from './helpers';

/** Arrastra entre dos casillas del mapa. */
async function stroke(p: Page, a: [number, number], b: [number, number]) {
  const r = (await p.locator('mesa-board svg.map rect').first().boundingBox())!, d = { c: r.width / 28, r: r.height / 20 };
  const at = ([x, y]: [number, number]) => [r.x + x * d.c, r.y + y * d.r] as const;
  await p.mouse.move(...at(a)); await p.mouse.down(); await p.mouse.move(...at([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]), { steps: 3 }); await p.mouse.move(...at(b), { steps: 3 }); await p.mouse.up();
}
test('dibujar un mapa: salas, muros, puertas, objetos y deshacer', async ({ browser }, info) => {
  const dm = await newUser(browser, info, 'Marta'), pl = await newUser(browser, info, 'Luis'), p = dm.page;
  const c = await call(dm.api, 'POST', '/campaigns', { name: 'La mina perdida' }); await call(pl.api, 'POST', `/invites/${c.inviteCode}`);
  await p.goto(`/campana/${c.id}`); await p.getByRole('button', { name: 'Nuevo escenario' }).click(); await p.getByLabel('Nombre').fill('Guarida'); await shot(p, info, '110-nuevo');
  await p.getByRole('button', { name: 'Crear y preparar' }).click(); await expect(p.locator('map-editor')).toBeVisible();
  const [s] = (await call(dm.api, 'GET', `/campaigns/${c.id}/scenes`)).scenes, get = async () => (await call(dm.api, 'GET', `/scenes/${s.id}`)).design;
  await stroke(p, [3.5, 3.5], [9.5, 8.5]); await stroke(p, [9.5, 5.5], [15.5, 6.5]); await stroke(p, [15.5, 3.5], [22.5, 11.5]);
  await expect.poll(async () => [...((await get())?.cells ?? '')].filter((x) => x === 's').length).toBe(42 + 12 + 70);
  await p.getByRole('radio', { name: 'Puertas' }).click(); await stroke(p, [10, 5.5], [10, 5.5]); await p.getByRole('radio', { name: 'Secreta' }).click(); await stroke(p, [16, 9.5], [16, 9.5]);
  await p.getByRole('radio', { name: 'Muros' }).click(); await stroke(p, [18, 4], [18, 8]); await stroke(p, [20, 5], [22, 8]);
  await p.getByRole('radio', { name: 'Objetos' }).click(); await p.getByRole('button', { name: 'Hoguera' }).click(); await stroke(p, [5, 6], [5, 6]); await p.getByRole('button', { name: 'Trampa' }).click(); await stroke(p, [7.5, 7.5], [7.5, 7.5]);
  await expect.poll(async () => (await get()).objects.map((o: any) => o.t)).toEqual(['hoguera', 'trampa']);
  await p.getByRole('radio', { name: 'Rótulos' }).click(); await p.getByLabel('Texto del rótulo').fill('Guarida'); await stroke(p, [6, 4.5], [6, 4.5]);
  await expect.poll(async () => (await get()).labels.length).toBe(1); const d = await get();
  expect(Object.values(d.edges).filter((x) => x === 'wall')).toHaveLength(4); expect(d.lines).toEqual([[20, 5, 22, 8]]); expect(d.edges['v:10:5']).toBe('door'); expect(d.edges['v:16:9']).toBe('secret');
  await shot(p, info, '111-dibujado');
  await p.getByRole('button', { name: 'Deshacer' }).click(); await expect.poll(async () => (await get()).labels.length).toBe(0); await p.getByRole('button', { name: 'Rehacer' }).click(); await expect.poll(async () => (await get()).labels.length).toBe(1);
  await p.getByRole('button', { name: 'Listo' }).click();
  // Fuera del editor, pulsar la puerta la abre; el jugador no recibe la trampa ni la puerta secreta
  const P = pl.page; const got: any[] = []; P.on('websocket', (w) => w.on('framereceived', (f) => { const m = JSON.parse(String(f.payload)); if (m.scene?.design) got.push(m.scene.design); }));
  await P.goto(`/mesa/${c.id}`); await expect(P.locator('canvas.art')).toBeVisible(); await expect.poll(() => got.length).toBeGreaterThan(0); expect(JSON.stringify(got)).not.toMatch(/secret|trampa/);
  const r = (await p.locator('mesa-board svg.map rect').first().boundingBox())!; await p.mouse.click(r.x + (r.width * 10) / 28, r.y + (r.height * 5.5) / 20); await expect.poll(async () => (await get()).edges['v:10:5']).toBe('open'); await expect.poll(() => got.at(-1).edges['v:10:5']).toBe('open');
  await P.waitForTimeout(300); await shot(P, info, '112-jugador'); expect(dm.errors).toEqual([]); expect(pl.errors).toEqual([]);
});

test('mapas al azar y acabados', async ({ browser }, info) => {
  const { page: p, api, errors } = await newUser(browser, info, 'Marta'); const c = await call(api, 'POST', '/campaigns', { name: 'La mina perdida' });
  await p.goto(`/campana/${c.id}`); await p.getByRole('button', { name: 'Nuevo escenario' }).click(); await p.getByLabel('Nombre').fill('Ruinas'); await p.getByRole('radio', { name: /Mazmorra/ }).click(); await p.getByRole('button', { name: 'Crear y preparar' }).click();
  await expect(p.locator('canvas.art')).toBeVisible(); await p.waitForTimeout(400); await shot(p, info, '113-mazmorra');
  const looks = ['Pergamino', 'Cripta', 'Infernal']; let i = 0;
  for (const g of ['Cueva', 'Bosque', 'Taberna']) { await p.getByRole('button', { name: `${g} al azar` }).click(); await p.waitForTimeout(400); await shot(p, info, `114-${g.toLowerCase()}`); await p.getByRole('radio', { name: looks[i] }).click(); await p.waitForTimeout(400); await shot(p, info, `115-${looks[i++].toLowerCase()}`); }
  const [s] = (await call(api, 'GET', `/campaigns/${c.id}/scenes`)).scenes; await expect.poll(async () => (await call(api, 'GET', `/scenes/${s.id}`)).design.style).toBe('infernal');
  await p.goto(`/campana/${c.id}`); await expect(p.locator('map-canvas canvas').first()).toBeVisible(); await p.waitForTimeout(200); await shot(p, info, '116-miniatura'); expect(errors).toEqual([]);
});
