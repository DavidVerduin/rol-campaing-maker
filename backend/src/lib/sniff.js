const at = (b, off, s) => b.length >= off + s.length && b.toString('latin1', off, off + s.length) === s;

/** Tipo real según los primeros bytes. No se admite SVG: puede contener scripts. */
export function sniff(b) {
  if (at(b, 0, '\x89PNG\r\n\x1a\n')) return ['image', 'image/png'];
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return ['image', 'image/jpeg'];
  if (at(b, 0, 'RIFF') && at(b, 8, 'WEBP')) return ['image', 'image/webp'];
  if (at(b, 0, 'GIF87a') || at(b, 0, 'GIF89a')) return ['image', 'image/gif'];
  if (at(b, 0, 'RIFF') && at(b, 8, 'WAVE')) return ['audio', 'audio/wav'];
  if (at(b, 0, 'OggS')) return ['audio', 'audio/ogg'];
  if (at(b, 0, 'fLaC')) return ['audio', 'audio/flac'];
  if (at(b, 0, 'ID3') || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0 && (b[1] & 0x06) !== 0)) return ['audio', 'audio/mpeg'];
  if (at(b, 4, 'ftypM4A') || at(b, 4, 'ftypmp42') || at(b, 4, 'ftypisom')) return ['audio', 'audio/mp4'];
  return null;
}
