/** Golpes de dado sintetizados: sin ficheros de audio. */
let ctx: AudioContext | undefined, noise: AudioBuffer;
/** Los navegadores solo dejan sonar tras un gesto de la persona. */
export function unlock() { try { ctx ??= new AudioContext(); if (ctx.state === 'suspended') void ctx.resume(); } catch { /* sin audio */ } }
/** Contexto de sonido, solo si el navegador ya deja sonar. */
export const audio = () => (ctx?.state === 'running' ? ctx : null);
function hiss(ctx: AudioContext) {
  if (!noise) { noise = ctx.createBuffer(1, ctx.sampleRate * .08, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 4; }
  return noise;
}
export function knock(force: number) {
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); src.buffer = hiss(ctx); src.playbackRate.value = .8 + Math.random() * .5; f.type = 'bandpass'; f.frequency.value = 1500 + Math.random() * 1400; f.Q.value = 1.6; g.gain.value = .55 * force; src.connect(f).connect(g).connect(ctx.destination); src.start(t);
  const o = ctx.createOscillator(), og = ctx.createGain(); o.frequency.setValueAtTime(190 + Math.random() * 50, t); o.frequency.exponentialRampToValueAtTime(70, t + .07); og.gain.setValueAtTime(.32 * force, t); og.gain.exponentialRampToValueAtTime(.001, t + .09); o.connect(og).connect(ctx.destination); o.start(t); o.stop(t + .1);
}
/** Cómo acaba un ataque: golpe seco, golpe con brillo, aire o bajón. */
export function strike(how: 'hit' | 'crit' | 'miss' | 'fumble') {
  if (!ctx || ctx.state !== 'running') return; const c = ctx, t = c.currentTime;
  const tone = (type: OscillatorType, a: number, b: number, at: number, len: number, vol: number) => { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(a, t + at); o.frequency.exponentialRampToValueAtTime(b, t + at + len); g.gain.setValueAtTime(vol, t + at); g.gain.exponentialRampToValueAtTime(.001, t + at + len); o.connect(g).connect(c.destination); o.start(t + at); o.stop(t + at + len); };
  if (how === 'miss') { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = hiss(c); s.playbackRate.value = .3; f.type = 'bandpass'; f.frequency.setValueAtTime(1600, t); f.frequency.exponentialRampToValueAtTime(350, t + .26); g.gain.value = .5; s.connect(f).connect(g).connect(c.destination); s.start(t); return; }
  if (how === 'fumble') { tone('triangle', 300, 210, 0, .18, .16); tone('triangle', 220, 90, .17, .34, .18); return; }
  knock(1); tone('sine', 170, 45, 0, .22, .5); if (how === 'crit') { tone('triangle', 660, 655, .05, .3, .14); tone('triangle', 990, 985, .15, .45, .14); }
}
