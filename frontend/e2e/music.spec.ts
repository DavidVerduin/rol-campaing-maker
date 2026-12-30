import { expect, Page, test } from '@playwright/test';
import { wav } from './fixtures';
import { call, shot } from './helpers';
import { table } from './seed';

/** Como el reproductor de verdad: al cargar otra canción se recarga y vuelve a avisar «ready». */
const FAKE = `window.cmds=[];const L={};const c={addListener:(e,f)=>{L[e]=f;if(e==='ready')setTimeout(f,50)},play(){cmds.push('play');L.playback_update?.({data:{isPaused:false,position:0,duration:1}})},resume(){cmds.push('resume')},pause(){cmds.push('pause')},loadEntity(u,v,s){cmds.push('load '+u+' '+s);setTimeout(()=>L.ready?.(),50)},destroy(){cmds.push('destroy')}};setTimeout(()=>window.onSpotifyIframeApiReady({createController(el,o,cb){cmds.push('create '+o.uri);el.style.cssText='height:152px;border-radius:12px;background:#334';el.textContent='Reproductor de Spotify';cb(c)}}),50)`;
const spy = (p: Page) => p.addInitScript(() => { const l: HTMLAudioElement[] = ((window as any).auds = []); const A = Audio; (window as any).Audio = class extends A { constructor() { super(); l.push(this); } }; });
const cmds = (p: Page) => p.frame({ url: /spotify\.html/ })?.evaluate(() => (window as any).cmds as string[]);
const last = (p: Page) => p.evaluate(() => { const a = (window as any).auds.at(-1) as HTMLAudioElement; return a && { paused: a.paused, t: a.currentTime, v: a.volume }; });

test('música subida y de Spotify, igual para todos y con volumen propio', async ({ browser }, info) => {
  const { dm, pl, c } = await table(browser, info); const D = dm.page, P = pl.page;
  for (const p of [D, P]) { await spy(p); await p.route('https://open.spotify.com/**', (r) => r.fulfill({ contentType: 'text/javascript', body: FAKE })); }
  await dm.api.post('/api/assets?kind=audio&name=Taberna', { data: wav(20), headers: { 'content-type': 'audio/wav' } });
  await D.goto(`/mesa/${c.id}`); await P.goto(`/mesa/${c.id}`); await expect(P.locator('svg .tk')).toHaveCount(4);
  await D.getByRole('tab', { name: 'Música' }).click(); await D.getByRole('button', { name: 'Añadir' }).last().click(); await shot(D, info, '70-anadir');
  await D.getByRole('button', { name: 'Elegir' }).click(); await D.getByRole('button', { name: 'Reproducir Taberna' }).click();
  await expect.poll(async () => (await last(P))?.paused).toBe(false); await P.waitForTimeout(1200);
  const [a, b] = [await last(D), await last(P)]; expect(Math.abs(a!.t - b!.t)).toBeLessThan(.7); expect(b!.t).toBeGreaterThan(.8);
  // El volumen es de cada uno y se recuerda
  await P.getByRole('button', { name: 'Música y volumen' }).click(); await P.getByLabel('Volumen de la música').fill('0.2'); expect((await last(P))!.v).toBeCloseTo(.04, 2); expect((await last(D))!.v).toBeCloseTo(.25, 2); await shot(P, info, '71-volumen');
  // Quien entra tarde se engancha donde va
  await P.reload(); await expect.poll(async () => (await last(P))?.t ?? 0).toBeGreaterThan(1.5); expect((await last(P))!.v).toBeCloseTo(.04, 2);
  await D.getByRole('button', { name: 'Pausar para todos' }).click(); await expect.poll(async () => (await last(P))?.paused).toBe(true);
  // Escenario con música de Spotify
  const s2 = await call(dm.api, 'POST', `/campaigns/${c.id}/scenes`, { name: 'Bosque' });
  await D.getByLabel('Escenario', { exact: true }).first().selectOption(s2.id); await expect(D.getByText('De «Bosque»')).toBeVisible(); await D.getByRole('button', { name: 'Añadir' }).first().click();
  await D.getByLabel(/Enlace de Spotify/).fill('https://example.com/x'); await D.getByRole('button', { name: 'Añadir de Spotify' }).click(); await expect(D.getByText('Pega el enlace de una canción')).toBeVisible();
  await D.getByLabel(/Enlace de Spotify/).fill('https://open.spotify.com/album/1DFixLWuPkv3KT3TnV35m3?si=x'); await D.getByRole('button', { name: 'Añadir de Spotify' }).click(); await expect(D.locator('music-panel .t')).toHaveCount(2, { timeout: 8000 });
  await D.getByRole('button', { name: /Mostrar/ }).click();
  await expect.poll(() => cmds(P)).toEqual(['create spotify:album:1DFixLWuPkv3KT3TnV35m3', 'play']);
  await expect(P.frameLocator('iframe').getByText('Reproductor de Spotify')).toBeVisible(); await P.waitForTimeout(300); await shot(P, info, '72-spotify'); await shot(D, info, '73-dm-musica');
  await P.getByRole('button', { name: 'Silenciar para mí' }).click(); await expect.poll(async () => (await cmds(P))?.at(-1)).toBe('pause'); expect((await cmds(D))?.at(-1)).toBe('play');
  expect(dm.errors).toEqual([]); expect(pl.errors).toEqual([]);
});

test('entrar con una canción de Spotify empezada la coloca una vez, sin recargarse en bucle', async ({ browser }, info) => {
  const { dm, pl, c } = await table(browser, info); const P = pl.page, uri = 'spotify:track:11dFghVXANMlKmJXsNCbNl', other = 'spotify:track:4iV5W9uYEdYUVa79Axb7Rh';
  await P.route('https://open.spotify.com/**', (r) => r.fulfill({ contentType: 'text/javascript', body: FAKE }));
  const [a, b] = [await call(dm.api, 'POST', `/campaigns/${c.id}/tracks`, { url: uri }), await call(dm.api, 'POST', `/campaigns/${c.id}/tracks`, { url: other })];
  const music = (x: object) => call(dm.api, 'PUT', `/campaigns/${c.id}/music`, x), list = async () => (await cmds(P)) ?? [];
  await music({ trackId: a.id, playing: true, pos: 60 }); await P.goto(`/mesa/${c.id}`);
  await expect.poll(async () => (await list()).at(-1)).toBe('play'); await P.waitForTimeout(1500);
  const l = await list(); expect(l).toHaveLength(3); expect(l[0]).toBe(`create ${uri}`); expect(Number(l[1].split(' ')[2])).toBeGreaterThanOrEqual(60); expect(Number(l[1].split(' ')[2])).toBeLessThan(75);
  // La mesa responde mientras suena; pausar, reanudar y cambiar de canción siguen igual
  await P.getByRole('button', { name: 'Cerrar música' }).click(); await P.getByRole('tab', { name: 'Dados' }).click(); await expect(P.locator('dice-tray')).toBeVisible();
  await music({ playing: false }); await expect.poll(async () => (await list()).at(-1)).toBe('pause'); await music({ playing: true }); await expect.poll(async () => (await list()).at(-1)).toBe('resume');
  await music({ trackId: b.id, playing: true, pos: 30 }); await expect.poll(async () => (await list()).at(-1)).toBe('play'); await P.waitForTimeout(800);
  expect((await list()).filter((x) => x.startsWith('load '))).toHaveLength(2); expect((await list()).at(-2)).toMatch(new RegExp(`^load ${other} 3\\d$`));
  expect(pl.errors).toEqual([]);
});
