import { expect, test } from '@playwright/test';
import { bounce, center, sectors } from '../src/app/dice/sector';
import { call, shot } from './helpers';
import { table } from './seed';

test('los sectores: nadie se sale ni pisa al vecino, y todos caben legibles', () => {
  for (const [n, w, h, min] of [[12, 366, 750, 100], [20, 1416, 806, 130], [1, 366, 750, 200], [7, 796, 1086, 200], [3, 1416, 806, 300]]) {
    const g = sectors(n, w, h, 66); expect(g.size).toBeGreaterThan(min); expect(g.cols * g.rows).toBeGreaterThanOrEqual(n); const c = Array.from({ length: n }, (_, i) => center(i, n, g, w, h, 66));
    for (const p of c) { expect(Math.abs(p.x) + w / g.cols / 2).toBeLessThanOrEqual(w / 2 + .01); expect(Math.abs(p.y - 33) + h / g.rows / 2).toBeLessThanOrEqual(h / 2 + .01); }
    for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) expect(Math.abs(c[i].x - c[j].x) > w / g.cols - .01 || Math.abs(c[i].y - c[j].y) > h / g.rows - .01).toBe(true);
  }
  // El rebote solo se mira en sectores de más de .5: en uno minúsculo, el dado va y vuelve entre dos de las 101 muestras y no se nota.
  for (let k = 0; k < 200; k++) {
    const a = Math.random() * 4, b = Math.random() * 3, t = Math.random() * 7, d = Math.random() * 40, l = Array.from({ length: 101 }, (_, i) => bounce(i / 100, a, b, t, d)), step = l.slice(1).map((p, i) => Math.sign(p.x - l[i].x)).filter(Boolean);
    expect(l.every((p) => Math.abs(p.x) <= a + 1e-9 && Math.abs(p.y) <= b + 1e-9)).toBe(true); expect(Math.hypot(l[100].x, l[100].y)).toBeLessThan(1e-9); if (a > .5 && d * Math.abs(Math.cos(t)) > a * 6) expect(step.some((x) => x !== step[0]), 'rebota').toBe(true);
  }
});

test('combate fácil: el DM tira la iniciativa de todos y la mesa lo ve', async ({ browser }, info) => {
  const { dm, pl, c, add } = await table(browser, info, true), D = dm.page, P = pl.page, still = info.project.name === 'tablet'; await call(dm.api, 'PATCH', `/campaigns/${c.id}`, { easy: false }); D.on('dialog', (d) => d.accept());
  for (let i = 1; i <= 7; i++) await add({ kind: 'enemy', name: `Bandido ${i}`, imageId: 'ico:bandido', x: 105 + i * 70, y: 595 });
  // Se activa en los ajustes de la campaña
  await D.goto(`/campana/${c.id}?tab=ajustes`); const box = D.getByRole('checkbox', { name: 'Combate fácil' }); await expect(box).not.toBeChecked(); await box.check(); await expect(D.getByText('Combate fácil activado')).toBeVisible(); await box.scrollIntoViewIfNeeded(); await shot(D, info, '360-ajuste');
  if (still) for (const p of [D, P]) await p.emulateMedia({ reducedMotion: 'reduce' }); // en tablet se prueba sin animación
  // El resultado dura un par de segundos: la página apunta cuántos totales ha llegado a enseñar
  await P.addInitScript(() => new MutationObserver(() => { const n = document.querySelectorAll('initiative-stage .done .t b').length; if (n) (window as any).sum = n; }).observe(document, { subtree: true, childList: true, attributes: true }));
  await D.goto(`/mesa/${c.id}`); await P.goto(`/mesa/${c.id}`); await expect(P.locator('svg .tk')).toHaveCount(11); await D.getByRole('button', { name: 'Iniciar combate' }).click(); await expect(D.locator('turn-bar li')).toHaveCount(12); await expect(P.locator('turn-bar li')).toHaveCount(11);
  await expect(P.getByText('Esperando la iniciativa')).toBeVisible(); await expect(P.getByRole('button', { name: 'Tirar iniciativa' })).toHaveCount(0); expect((await D.locator('turn-bar .im').first().boundingBox())!.width).toBeGreaterThanOrEqual(52); await shot(D, info, '361-espera');
  const ov = (p: typeof D) => p.getByRole('status', { name: 'Iniciativa de todos' }), read = (p: typeof D) => ov(p).locator('.c').evaluateAll((l) => l.map((e) => [(e as HTMLElement).dataset['init'], e.querySelector('.t b')!.textContent!]));
  await D.getByRole('button', { name: 'Tirar iniciativa' }).click(); await expect(ov(P)).toBeVisible(); await expect(ov(D)).toBeVisible();
  const [bar, a, b] = await Promise.all([P.locator('turn-bar li small').first().textContent(), read(D).then(Object.fromEntries), read(P).then(Object.fromEntries)]); expect(Object.keys(a)).toHaveLength(12); expect(Object.keys(b)).toHaveLength(11); expect(b['Emboscada']).toBeUndefined(); for (const k of Object.keys(b)) expect(b[k]).toBe(a[k]);
  const fits = await ov(P).locator('.c').evaluateAll((l) => l.every((e) => { const r = e.getBoundingClientRect(), n = e.querySelector('span')!.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && n.height >= 20; })); expect(fits).toBe(true);
  // Mientras ruedan, la barra no adelanta el resultado
  expect(bar).toBe('…'); if (!still) { await P.waitForTimeout(500); await shot(P, info, '362-rodando'); }
  if (still) { await P.waitForTimeout(350); await shot(P, info, '363-resultado'); } await expect.poll(() => P.evaluate(() => (window as any).sum), { timeout: 20000 }).toBe(11);
  // Al acabar, la barra se ordena con esos números. Un toque la salta
  await ov(D).click({ timeout: 2000 }).catch(() => {}); await expect(ov(D)).toHaveCount(0); await expect(ov(P)).toHaveCount(0, { timeout: 15000 });
  for (const [p, r] of [[D, a], [P, b]] as const) { const l = (await p.locator('turn-bar li button').evaluateAll((x) => x.map((e) => /^(.*), iniciativa (-?\d+)$/.exec(e.getAttribute('aria-label')!)!.slice(1)))); expect(Object.fromEntries(l)).toEqual(r); const n = l.map((x) => +x[1]); expect(n).toEqual([...n].sort((x, y) => y - x)); }
  await expect(D.locator('turn-bar .cur')).toHaveCount(1); await D.waitForTimeout(700); await shot(D, info, '364-ordenada'); await shot(P, info, '365-ordenada-jugador');
  // Relanzar vuelve a tirar la de todos
  await D.getByRole('button', { name: 'Relanzar: tirar la iniciativa' }).click(); await expect(ov(P)).toBeVisible(); await ov(P).click(); await expect(ov(P)).toHaveCount(0); await expect(D.getByRole('button', { name: 'Fin del turno' })).toBeEnabled();
  expect(dm.errors).toEqual([]); expect(pl.errors).toEqual([]);
});
