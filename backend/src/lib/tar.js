import fs from 'node:fs';

/** TAR mínimo (ustar, solo ficheros): se abre con cualquier programa y no necesita librerías. */
export function tarHeader(name, size) {
  const h = Buffer.alloc(512); const put = (s, at) => h.write(s, at, 'latin1'), oct = (n, l) => n.toString(8).padStart(l, '0') + '\0';
  put(name, 0); put(oct(0o644, 7), 100); put(oct(0, 7), 108); put(oct(0, 7), 116); put(oct(size, 11), 124); put(oct(Math.floor(Date.now() / 1000), 11), 136); put('        ', 148); put('0', 156); put('ustar\0' + '00', 257);
  put(h.reduce((a, b) => a + b, 0).toString(8).padStart(6, '0') + '\0 ', 148);
  return h;
}
export const tarPad = (size) => Buffer.alloc((512 - (size % 512)) % 512);
/** Índice {nombre: {at, size}} sin cargar el contenido. */
export function tarIndex(fd, total, maxFiles = 2000) {
  const out = new Map(), h = Buffer.alloc(512); let at = 0;
  while (at + 512 <= total) {
    fs.readSync(fd, h, 0, 512, at); if (!h[0]) break;
    const str = (a, b) => h.toString('latin1', a, b).split('\0')[0], size = parseInt(str(124, 136).trim(), 8);
    if (str(257, 262) !== 'ustar' || !(size >= 0) || at + 512 + size > total || out.size >= maxFiles) return null;
    if (h[156] === 48 || h[156] === 0) out.set(str(0, 100), { at: at + 512, size });
    at += 512 + Math.ceil(size / 512) * 512;
  }
  return out;
}
