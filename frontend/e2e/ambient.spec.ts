import { expect, Page, test } from '@playwright/test';
import { around, BACKDROPS, tile } from '../src/app/core/backdrops';
import { THEMES } from '../src/app/core/themes';
import { Area, inside, origin, reached, stretch } from '../src/app/mesa/area';
import { EFFECTS, synth } from '../src/app/music/effects';
import { call, shot } from './helpers';
import { at, table } from './seed';

const g = { type: 'square', size: 70, ox: 0, oy: 0, color: '#000', opacity: 1, snap: true, unit: 1.5 } as const, c = (x: number, y: number) => ({ x: (x + .5) * 70, y: (y + .5) * 70 });
const css = (p: Page, v: string) => p.evaluate((v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim(), v);

test('todas las paletas cumplen contraste AA', () => {
  const lum = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)).reduce((a, v, i) => a + v * [.2126, .7152, .0722][i], 0);
  const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
  for (const t of THEMES) {
    for (const v of Object.values(t.vars)) expect(v).toMatch(/^#[0-9a-f]{6}$/);
    for (const text of ['paper', 'muted', 'brass', 'wine', 'leaf', 'sky', 'violet']) for (const bg of ['felt', 'felt-2', 'felt-3']) expect(ratio(t.vars[text], t.vars[bg]), `${t.id}: ${text} sobre ${bg}`).toBeGreaterThanOrEqual(4.5);
    for (const bg of ['brass', 'brass-2']) expect(ratio(t.vars['brass-ink'], t.vars[bg]), `${t.id}: tinta sobre ${bg}`).toBeGreaterThanOrEqual(4.5);
  }
});

test('cualquier fondo se lee con cualquier paleta', async ({ page }, info) => {
  test.skip(info.project.name !== 'pc'); expect(THEMES.length).toBeGreaterThanOrEqual(12); expect(BACKDROPS.length).toBeGreaterThanOrEqual(8); await page.goto('/entrar');
  const jobs = THEMES.flatMap((t) => BACKDROPS.map((b) => ({ id: `${t.id} + ${b.id}`, plain: b.id === 'liso', url: tile(b.id, t.vars['felt-3']), bgs: [t.vars['felt'], t.vars['felt-2']], texts: ['paper', 'muted', 'brass', 'wine', 'leaf', 'sky', 'violet'].map((k) => t.vars[k]) })));
  // Se pinta cada combinación y se compara cada texto con el píxel más claro y el más oscuro del fondo
  const out = await page.evaluate(async (jobs) => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 240; const g = cv.getContext('2d', { willReadFrequently: true })!, r: { id: string; min: number; inks: number }[] = [];
    const f = (v: number) => (v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4), lum = (a: ArrayLike<number>, i = 0) => .2126 * f(a[i] / 255) + .7152 * f(a[i + 1] / 255) + .0722 * f(a[i + 2] / 255), hex = (h: string) => lum([1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
    for (const j of jobs) {
      const im = j.url === 'none' ? null : new Image(); if (im) { im.src = j.url.slice(5, -2); await im.decode(); } let min = 99, inks = 0;
      for (const bg of j.bgs) { g.fillStyle = bg; g.fillRect(0, 0, 240, 240); if (im) { g.fillStyle = g.createPattern(im, 'repeat')!; g.fillRect(0, 0, 240, 240); } const d = g.getImageData(0, 0, 240, 240).data; let lo = 9, hi = -1; const base = hex(bg); for (let i = 0; i < d.length; i += 4) { const l = lum(d, i); if (l < lo) lo = l; if (l > hi) hi = l; if (Math.abs(l - base) > 1e-4) inks++; } for (const t of j.texts) for (const l of [lo, hi]) { const [x, y] = [hex(t), l].sort((a, b) => b - a); min = Math.min(min, (x + .05) / (y + .05)); } }
      r.push({ id: j.id, min, inks: inks / (2 * 240 * 240) });
    } return r;
  }, jobs);
  expect(out).toHaveLength(THEMES.length * BACKDROPS.length); for (const [i, r] of out.entries()) { expect(r.min, r.id).toBeGreaterThanOrEqual(4.5); if (jobs[i].plain) expect(r.inks, r.id).toBe(0); else expect(r.inks, r.id).toBeGreaterThan(.01); }
  await page.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(${BACKDROPS.length},1fr);font:13px sans-serif">${THEMES.flatMap((t) => BACKDROPS.map((b) => `<div style='height:112px;padding:6px;color:${t.vars['paper']};background:${t.vars['felt']} ${tile(b.id, t.vars['felt-3'])}'>${t.name}<br>${b.name}</div>`)).join('')}${BACKDROPS.map((b) => `<div style='height:112px;background:#0c1112 ${around(b.id, THEMES[0])}'></div>`).join('')}</body>`); await page.screenshot({ path: 'test-results/shots/154-todas.png', fullPage: true });
});

test('geometría de las áreas', () => {
  const area = (shape: Area['shape'], o: { x: number; y: number }, a: number, n: number): Area => ({ by: 'x', name: '', dm: false, shape, ...o, a, n }), has = (a: Area, ...l: [number, number][]) => l.map(([x, y]) => inside(a, g, c(x, y)));
  expect(has(area('sphere', { x: 350, y: 350 }, 0, 4), [5, 5], [8, 5], [9, 5], [8, 8])).toEqual([true, true, false, false]);
  expect(has(area('cone', c(0, 5), 0, 3), [0, 5], [1, 5], [3, 5], [4, 5], [2, 6], [1, 6], [2, 7])).toEqual([false, true, true, false, true, false, false]);
  expect(has(area('line', c(0, 0), 0, 6), [0, 0], [1, 0], [6, 0], [7, 0], [3, 1])).toEqual([false, true, true, false, false]);
  expect(has(area('cube', { x: 210, y: 210 }, Math.PI * 1.25, 2), [2, 2], [1, 1], [0, 0], [3, 3])).toEqual([true, true, false, false]);
  expect(origin(g, 'cube', { x: 75, y: 66 })).toEqual({ x: 70, y: 70 }); expect(origin(g, 'line', { x: 75, y: 66 })).toEqual({ x: 105, y: 35 });
  expect(stretch(g, 'cone', { x: 0, y: 0 }, { x: 215, y: 0 })).toEqual({ a: 0, n: 3 });
  const big = { ...area('sphere', { x: 0, y: 0 }, 0, 1), n: 1 }; expect(reached(big, g, { x: 140, y: 70, size: 1 })).toBe(false); expect(reached(big, g, { x: 70, y: 70, size: 2 })).toBe(true);
});

test('cada efecto se oye y no satura', async ({ page }) => {
  await page.goto('/entrar');
  const out = await page.evaluate(async ([src, ids]) => {
    const synth = new Function(`return (${src})`)() as (c: BaseAudioContext, o: AudioNode, id: string, t: number) => void, r: Record<string, number[]> = {};
    for (const id of ids as string[]) { const x = new OfflineAudioContext(1, 44100 * 6, 44100); synth(x, x.destination, id, 0); const d = (await x.startRendering()).getChannelData(0); let peak = 0, end = 0; d.forEach((v, i) => { const a = Math.abs(v); if (a > peak) peak = a; if (a > .002) end = i; }); r[id] = [peak, end / 44100]; }
    return r;
  }, [synth.toString(), EFFECTS.map((e) => e.id)] as const);
  console.log(JSON.stringify(out));
  for (const [id, [peak, end]] of Object.entries(out)) { expect(peak, id).toBeGreaterThan(.15); expect(peak, id).toBeLessThanOrEqual(1); expect(end, id).toBeGreaterThan(.3); expect(end, id).toBeLessThan(5); }
});

test('paletas: cada uno la suya, en todas las pantallas y dispositivos', async ({ browser }, info) => {
  const { dm, pl, c, pc } = await table(browser, info), D = dm.page, P = pl.page, look = (p: Page) => p.evaluate(() => document.documentElement.dataset['theme']);
  await D.goto(`/mesa/${c.id}`); await expect(D.locator('svg .tk')).toHaveCount(5); expect(await css(D, '--felt')).toBe('#12201d');
  await P.goto('/cuenta'); const pick = P.getByRole('radio', { name: /Cripta/ }); await pick.click(); await expect(pick).toBeChecked(); await expect.poll(() => css(P, '--felt')).toBe('#14181f'); await pick.scrollIntoViewIfNeeded(); await shot(P, info, '150-paletas');
  // Vale en todas partes y al volver a entrar; el DM sigue con la suya
  for (const [url, seen] of [['/', 'La mina perdida'], [`/campana/${c.id}`, 'Jugar'], [`/personaje/${pc.id}`, 'Pícara'], [`/mesa/${c.id}`, 'Mi ficha']]) { await P.goto(url); await expect(P.getByText(seen).first()).toBeVisible(); expect(await look(P), url).toBe('cripta'); }
  await D.reload(); await expect(D.locator('svg .tk')).toHaveCount(5); expect(await look(D)).toBe('tapete');
  const tab = (n: string) => P.locator('aside nav').last().getByRole('tab', { name: n }).click();
  for (const t of ['taberna', 'feerico', 'infierno', 'abismo', 'pergamino']) { await call(pl.api, 'PATCH', '/auth/me', { theme: t }); await P.reload(); await expect(P.locator('svg .tk')).toHaveCount(4); expect(await look(P)).toBe(t); if (info.project.name !== 'pc') await tab('Mi ficha'); await P.waitForTimeout(300); await shot(P, info, `151-${t}`); }
  await call(dm.api, 'PATCH', '/auth/me', { theme: 'pergamino' }); await D.reload(); await expect(D.locator('svg .tk')).toHaveCount(5); await shot(D, info, '152-dm-pergamino');
  // Sin sesión, los colores de fábrica
  await P.goto('/cuenta'); await P.getByRole('button', { name: 'Cerrar sesión' }).click(); await expect(P.getByRole('button', { name: 'Entrar', exact: true })).toBeVisible(); expect(await css(P, '--felt')).toBe('#12201d');
  expect(dm.errors).toEqual([]); expect(pl.errors).toEqual([]);
});

test('fondos: se combinan con la paleta que haya, llegan a la mesa y no tapan el mapa', async ({ browser }, info) => {
  const { dm, pl, c } = await table(browser, info), P = pl.page, back = (p: Page, sel: string) => p.locator(sel).first().evaluate((e) => getComputedStyle(e).backgroundImage);
  const mesa = async () => { await P.goto(`/mesa/${c.id}`); await expect(P.locator('svg .tk')).toHaveCount(4); if (info.project.name !== 'pc') await P.locator('aside nav').last().getByRole('tab', { name: 'Mi ficha' }).click(); await P.waitForTimeout(300); };
  await call(pl.api, 'PATCH', '/auth/me', { theme: 'pergamino' }); await mesa(); expect(await back(P, 'mesa-board')).toBe('none');
  await P.goto('/cuenta'); const pick = P.getByRole('radio', { name: 'Escamas' }); await pick.click(); await expect(pick).toBeChecked(); await expect(P.getByRole('radio', { name: /Pergamino/ })).toBeChecked(); await expect.poll(() => back(P, 'body')).toContain('svg'); await shot(P, info, '155-fondos');
  await mesa(); expect(await back(P, 'mesa-board')).toContain('svg'); expect(await back(P, 'aside')).toContain('svg'); expect(await css(P, '--felt')).toBe('#f3ead7');
  // El mapa va encima, con su propio suelo opaco: el patrón solo asoma alrededor
  expect(await P.locator('mesa-board svg.map rect').first().evaluate((e) => [e.getAttribute('fill'), getComputedStyle(e).opacity])).toEqual([expect.stringMatching(/^#[0-9a-f]{6}$/), '1']);
  for (const [t, b] of [['oceano', 'olas'], ['corte', 'rombos']]) { await call(pl.api, 'PATCH', '/auth/me', { theme: t, backdrop: b }); await mesa(); await shot(P, info, `156-${t}-${b}`); }
  expect(dm.errors).toEqual([]); expect(pl.errors).toEqual([]);
});

test('áreas: se marcan arrastrando, las ve toda la mesa y dicen a quién alcanzan', async ({ browser }, info) => {
  const { dm, pl, c } = await table(browser, info), D = dm.page, P = pl.page;
  await D.goto(`/mesa/${c.id}`); await P.goto(`/mesa/${c.id}`); await expect(P.locator('svg .tk')).toHaveCount(4); await expect(D.locator('svg .tk')).toHaveCount(5);
  await P.getByRole('button', { name: 'Medir' }).click(); await P.getByRole('radio', { name: 'Esfera' }).click();
  const a = await at(P, 'Goblin 1'), b = await at(P, 'Goblin 2');
  await P.mouse.move(a.x, a.y); await P.mouse.down(); await P.mouse.move(b.x, b.y, { steps: 6 }); await P.mouse.up();
  await expect(P.locator('area-tools').getByText(/Dentro: .*Goblin 1/)).toBeVisible(); await expect(D.locator('[data-area=sphere]')).toHaveCount(1); await expect(D.getByText(/^Luis · 4,5 m$/)).toBeVisible(); await expect(D.locator('svg .tk .hit')).not.toHaveCount(0);
  await shot(P, info, '160-esfera'); await P.getByRole('button', { name: 'Más grande' }).click(); await expect(D.getByText(/^Luis · 6 m$/)).toBeVisible();
  // Cambiar de forma convierte la que hay; el DM pone la suya a la vez
  await P.getByRole('radio', { name: 'Cono' }).click(); await expect(D.locator('[data-area=cone]')).toHaveCount(1); await expect(D.locator('[data-area=sphere]')).toHaveCount(0);
  await D.getByRole('button', { name: 'Medir' }).click(); await D.getByRole('radio', { name: 'Línea' }).click(); const s = await at(D, 'Sildar'), l = await at(D, 'Goblin 2');
  await D.mouse.move(s.x, s.y); await D.mouse.down(); await D.mouse.move(l.x, l.y, { steps: 6 }); await D.mouse.up(); await expect(P.locator('[data-area]')).toHaveCount(2); await shot(D, info, '161-dm-linea'); await shot(P, info, '162-jugador');
  // Al cerrar la barra se quedan; quien entra tarde las ve; no estorban para mover
  await P.getByRole('button', { name: 'Medir' }).click(); await expect(P.locator('area-tools')).toHaveCount(0); await P.reload(); await expect(P.locator('[data-area]')).toHaveCount(2);
  await P.getByRole('button', { name: 'Medir' }).click(); await P.getByRole('radio', { name: 'Cubo' }).click(); await P.getByRole('button', { name: 'Quitar', exact: true }).click(); await expect(D.locator('[data-area]')).toHaveCount(1); await expect(P.getByRole('button', { name: 'Quitar las de todos' })).toHaveCount(0);
  await D.getByRole('button', { name: 'Quitar', exact: true }).click(); await expect(P.locator('[data-area]')).toHaveCount(0);
  expect(dm.errors).toEqual([]); expect(pl.errors).toEqual([]);
});

test('efectos: los lanza el DM, suenan en todos y respetan el silencio', async ({ browser }, info) => {
  const { dm, pl, c } = await table(browser, info), D = dm.page, P = pl.page;
  for (const p of [D, P]) await p.addInitScript(() => { const o = AudioContext.prototype.createOscillator; (window as any).osc = 0; AudioContext.prototype.createOscillator = function () { (window as any).osc++; return o.call(this); }; });
  const osc = (p: Page) => p.evaluate(() => (window as any).osc as number);
  await D.goto(`/mesa/${c.id}`); await P.goto(`/mesa/${c.id}`); await expect(P.locator('svg .tk')).toHaveCount(4); await P.locator('header b').first().click();
  await D.getByRole('tab', { name: 'Música' }).click(); await D.getByRole('button', { name: 'Campana' }).click(); await expect.poll(() => osc(P)).toBe(5); await expect.poll(() => osc(D)).toBe(5); await shot(D, info, '170-efectos');
  await P.getByRole('button', { name: 'Música y volumen' }).click(); await P.getByRole('button', { name: 'Silenciar la música' }).click(); await D.getByRole('button', { name: 'Campana' }).click(); await expect.poll(() => osc(D)).toBe(10); await P.waitForTimeout(300); expect(await osc(P)).toBe(5);
  expect(dm.errors).toEqual([]); expect(pl.errors).toEqual([]);
});
