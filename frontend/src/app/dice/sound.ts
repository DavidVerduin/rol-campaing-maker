/** Golpes de dado sintetizados: sin ficheros de audio. */
let ctx: AudioContext | undefined, noise: AudioBuffer;
/** Los navegadores solo dejan sonar tras un gesto de la persona. */
export function unlock() { try { ctx ??= new AudioContext(); if (ctx.state === 'suspended') void ctx.resume(); } catch { /* sin audio */ } }
/** Contexto de sonido, solo si el navegador ya deja sonar. */
export const audio = () => (ctx?.state === 'running' ? ctx : null);
export function knock(force: number) {
  if (!ctx || ctx.state !== 'running') return;
  if (!noise) { noise = ctx.createBuffer(1, ctx.sampleRate * .08, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 4; }
  const t = ctx.currentTime, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); src.buffer = noise; src.playbackRate.value = .8 + Math.random() * .5; f.type = 'bandpass'; f.frequency.value = 1500 + Math.random() * 1400; f.Q.value = 1.6; g.gain.value = .55 * force; src.connect(f).connect(g).connect(ctx.destination); src.start(t);
  const o = ctx.createOscillator(), og = ctx.createGain(); o.frequency.setValueAtTime(190 + Math.random() * 50, t); o.frequency.exponentialRampToValueAtTime(70, t + .07); og.gain.setValueAtTime(.32 * force, t); og.gain.exponentialRampToValueAtTime(.001, t + .09); o.connect(og).connect(ctx.destination); o.start(t); o.stop(t + .1);
}
