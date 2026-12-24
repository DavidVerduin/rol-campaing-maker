import { audio } from '../dice/sound';

export const EFFECTS: { id: string; label: string }[] = [
  { id: 'trueno', label: 'Trueno' }, { id: 'explosion', label: 'Explosión' }, { id: 'magia', label: 'Magia' }, { id: 'curacion', label: 'Curación' },
  { id: 'espadas', label: 'Espadas' }, { id: 'flecha', label: 'Flecha' }, { id: 'puerta', label: 'Puerta vieja' }, { id: 'rugido', label: 'Rugido' },
  { id: 'campana', label: 'Campana' }, { id: 'tambores', label: 'Tambores' }, { id: 'latido', label: 'Latido' }, { id: 'victoria', label: 'Victoria' },
];

/** Efectos sintetizados: sin ficheros, sin licencias y sin gastar cuota. No depende de nada de fuera para poder probarla aparte. */
export function synth(ctx: BaseAudioContext, out: AudioNode, id: string, t = ctx.currentTime): void {
  const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), data = buf.getChannelData(0); for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  // Límite suave: el ruido es distinto cada vez y no debe saturar nunca.
  const bus = ctx.createWaveShaper(); bus.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 1.5) / 1.5); bus.connect(out);
  const env = (at: number, dur: number, vol: number, attack: number) => { const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + dur); g.connect(bus); return g; };
  const noise = (at: number, dur: number, vol: number, type: BiquadFilterType, from: number, to: number, attack = 0.005, q = 1) => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = buf; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(from, t + at); f.frequency.exponentialRampToValueAtTime(to, t + at + dur); s.connect(f).connect(env(t + at, dur, vol, attack)); s.start(t + at, Math.random()); s.stop(t + at + dur); };
  const tone = (at: number, dur: number, vol: number, from: number, to = from, type: OscillatorType = 'sine', attack = 0.005) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(from, t + at); o.frequency.exponentialRampToValueAtTime(to, t + at + dur); o.connect(env(t + at, dur, vol, attack)); o.start(t + at); o.stop(t + at + dur); };
  const make: Record<string, () => void> = {
    trueno: () => { noise(0, 0.25, 0.5, 'highpass', 1800, 500); noise(0.05, 3.2, 0.9, 'lowpass', 420, 60, 0.03); noise(0.7, 2.4, 0.6, 'lowpass', 200, 50, 0.3); },
    explosion: () => { tone(0, 0.9, 0.7, 130, 28); noise(0, 1.6, 0.8, 'lowpass', 2600, 70, 0.008); noise(0.15, 1.8, 0.2, 'bandpass', 900, 250, 0.1); },
    magia: () => { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => { tone(i * 0.07, 1.1, 0.13, f, f * 1.01, 'triangle'); tone(i * 0.07, 0.8, 0.05, f * 2.01); }); noise(0, 1.3, 0.07, 'bandpass', 2000, 7000, 0.4, 3); },
    curacion: () => { [392, 494, 587, 784].forEach((f, i) => tone(i * 0.16, 1.8, 0.17, f, f, 'sine', 0.12)); tone(0.5, 1.8, 0.06, 1568, 1568, 'sine', 0.4); },
    espadas: () => { [0, 0.28, 0.45].forEach((at, i) => { noise(at, 0.07, 0.4, 'highpass', 3500, 2500, 0.002); [2150, 3370, 4710].forEach((f, k) => tone(at, 0.55 - k * 0.1, 0.13 / (k + 1), f * (1 + i * 0.07), f * (1 + i * 0.07) * 0.995, 'triangle', 0.002)); }); },
    flecha: () => { tone(0, 0.09, 0.3, 320, 140, 'triangle'); noise(0.03, 0.4, 0.5, 'bandpass', 3200, 1100, 0.06, 3); tone(0.42, 0.14, 0.7, 190, 70); noise(0.42, 0.06, 0.4, 'lowpass', 1500, 400, 0.002); },
    puerta: () => { let at = 0; for (let i = 0; i < 26; i++) { tone(at, 0.06, 0.16, 210 + Math.sin(i / 4) * 70 + i * 3, 160, 'sawtooth', 0.004); at += 0.035 + 0.03 * Math.abs(Math.sin(i / 5)); } tone(at + 0.1, 0.35, 0.8, 95, 40); noise(at + 0.1, 0.18, 0.5, 'lowpass', 900, 150, 0.003); },
    rugido: () => { [68, 73, 101].forEach((f) => { tone(0, 0.6, 0.16, f, f * 1.7, 'sawtooth', 0.2); tone(0.45, 1.5, 0.2, f * 1.6, f * 0.7, 'sawtooth', 0.1); }); noise(0.1, 1.9, 0.5, 'bandpass', 700, 220, 0.35, 1.5); },
    campana: () => { [[1, 0.35], [2, 0.2], [2.4, 0.16], [3, 0.1], [4.5, 0.06]].forEach(([k, v], i) => tone(0, 4 - i * 0.55, v, 196 * k, 196 * k, 'sine', 0.004)); noise(0, 0.05, 0.2, 'bandpass', 2400, 1200, 0.002); },
    tambores: () => { [0, 0.32, 0.64, 0.8, 0.96, 1.28, 1.6, 1.92, 2.08, 2.24].forEach((at, i) => { const hi = i % 5 === 3; tone(at, 0.4, hi ? 0.5 : 0.8, hi ? 165 : 105, hi ? 90 : 46); noise(at, 0.05, 0.2, 'lowpass', 1200, 300, 0.002); }); },
    latido: () => { [0, 0.95, 1.9].forEach((at) => { tone(at, 0.22, 0.9, 72, 40, 'sine', 0.02); tone(at + 0.27, 0.26, 0.65, 60, 34, 'sine', 0.02); }); },
    victoria: () => { [[0, 392, 0.2], [0.18, 392, 0.2], [0.36, 392, 0.2], [0.54, 523, 0.9], [0.54, 659, 0.9], [0.54, 784, 0.9]].forEach(([at, f, d]) => { tone(at, d + 0.15, 0.13, f, f, 'sawtooth', 0.03); tone(at, d + 0.15, 0.13, f, f, 'triangle', 0.02); }); },
  };
  if (Object.hasOwn(make, id)) make[id]();
}
export function playEffect(id: string, volume: number) {
  const ctx = audio(); if (!ctx || volume <= 0) return;
  const g = ctx.createGain(); g.gain.value = volume; g.connect(ctx.destination); synth(ctx, g, id); setTimeout(() => g.disconnect(), 6000);
}
