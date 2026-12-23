import { Page } from '@playwright/test';

/** Mapa de mazmorra dibujado en el navegador: sin material con derechos de autor en el repo. */
export async function map(page: Page, w: number, h: number): Promise<Buffer> {
  const url = await page.evaluate(([w, h]) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!;
    let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    g.fillStyle = '#1d1a17'; g.fillRect(0, 0, w, h);
    const floor = (x: number, y: number, a: number, b: number) => {
      g.fillStyle = '#6d6455'; g.fillRect(x, y, a, b);
      for (let i = x; i < x + a; i += 35) for (let j = y; j < y + b; j += 35) { g.fillStyle = `rgba(${r() > .5 ? '255,240,210' : '0,0,0'},${r() * .13})`; g.fillRect(i, j, 34, 34); }
      g.strokeStyle = '#0c0a08'; g.lineWidth = 10; g.strokeRect(x, y, a, b);
    };
    floor(w * .05, h * .1, w * .32, h * .42); floor(w * .5, h * .06, w * .42, h * .5); floor(w * .2, h * .66, w * .6, h * .26);
    g.fillStyle = '#6d6455'; g.fillRect(w * .36, h * .27, w * .15, 70); g.fillRect(w * .26, h * .5, 70, h * .18); g.fillRect(w * .68, h * .54, 70, h * .14);
    g.fillStyle = '#2f5d73'; g.beginPath(); g.ellipse(w * .72, h * .3, w * .09, h * .11, .3, 0, 7); g.fill();
    for (const [x, y] of [[.1, .16], [.32, .16], [.1, .46], [.55, .12], [.88, .12], [.88, .5], [.25, .72], [.75, .72]]) {
      const q = g.createRadialGradient(w * x, h * y, 0, w * x, h * y, 110); q.addColorStop(0, 'rgba(255,180,80,.6)'); q.addColorStop(1, 'rgba(255,150,50,0)'); g.fillStyle = q; g.fillRect(w * x - 110, h * y - 110, 220, 220);
    }
    return c.toDataURL('image/png');
  }, [w, h]);
  return Buffer.from(url.split(',')[1], 'base64');
}
/** Retrato de prueba: silueta sobre color. */
export async function face(page: Page, hue: number): Promise<Buffer> {
  const url = await page.evaluate((hue) => {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!;
    const q = g.createRadialGradient(128, 100, 10, 128, 128, 180); q.addColorStop(0, `hsl(${hue} 55% 58%)`); q.addColorStop(1, `hsl(${hue} 60% 18%)`); g.fillStyle = q; g.fillRect(0, 0, 256, 256);
    g.fillStyle = `hsl(${hue} 40% 12%)`; g.beginPath(); g.moveTo(128, 35); g.quadraticCurveTo(205, 70, 190, 160); g.lineTo(240, 256); g.lineTo(16, 256); g.lineTo(66, 160); g.quadraticCurveTo(51, 70, 128, 35); g.fill();
    g.fillStyle = `hsl(${hue + 30} 90% 75%)`; for (const x of [106, 150]) { g.beginPath(); g.ellipse(x, 118, 9, 5, 0, 0, 7); g.fill(); }
    return c.toDataURL('image/png');
  }, hue);
  return Buffer.from(url.split(',')[1], 'base64');
}
export function wav(seconds: number): Buffer {
  const rate = 8000, n = rate * seconds, b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin(i / 6) * 4000), 44 + i * 2);
  return b;
}
