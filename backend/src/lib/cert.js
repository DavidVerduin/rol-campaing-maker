import { createPrivateKey, generateKeyPairSync, randomBytes, sign, X509Certificate } from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';

/**
 * Certificado propio para la red local. El navegador solo deja usar el sensor de movimiento con HTTPS,
 * y la imagen no trae openssl: se escribe a mano el X.509 mínimo (DER) y lo firma node:crypto.
 */
const NAME = 'Rol Campaign Maker (red local)', DAYS = 800; // iOS rechaza los de más de 825 días

const tlv = (tag, ...parts) => {
  const body = Buffer.concat(parts), n = body.length;
  const len = n < 128 ? [n] : n < 256 ? [0x81, n] : [0x82, n >> 8, n & 255];
  return Buffer.concat([Buffer.from([tag, ...len]), body]);
};
const seq = (...p) => tlv(0x30, ...p), octets = (b) => tlv(0x04, b), bits = (b) => tlv(0x03, Buffer.from([0]), b);
const oid = (...n) => {
  const out = [n[0] * 40 + n[1]];
  for (const v of n.slice(2)) { const b = [v & 127]; for (let x = v >> 7; x; x >>= 7) b.unshift((x & 127) | 128); out.push(...b); }
  return tlv(0x06, Buffer.from(out));
};
const time = (d) => tlv(0x18, Buffer.from(d.toISOString().replace(/[-:T]|\.\d+/g, ''))); // GeneralizedTime
const ext = (id, value, critical) => seq(id, ...(critical ? [tlv(0x01, Buffer.from([255]))] : []), octets(value));
const ipBytes = (ip) => {
  if (net.isIPv4(ip)) return Buffer.from(ip.split('.').map(Number));
  const [a, b] = ip.split('::').map((s) => (s ? s.split(':') : [])), all = b ? [...a, ...Array(8 - a.length - b.length).fill('0'), ...b] : a;
  return Buffer.from(all.map((h) => h.padStart(4, '0')).join(''), 'hex');
};
const pem = (der) => `-----BEGIN CERTIFICATE-----\n${der.toString('base64').match(/.{1,64}/g).join('\n')}\n-----END CERTIFICATE-----\n`;

export function selfSigned(hosts, now = new Date()) {
  const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const algo = seq(oid(1, 2, 840, 10045, 4, 3, 2)); // ecdsa-with-SHA256
  const who = seq(tlv(0x31, seq(oid(2, 5, 4, 3), tlv(0x0c, Buffer.from(NAME)))));
  const serial = randomBytes(16); serial[0] = (serial[0] & 0x7f) | 0x40; // positivo y sin ceros delante
  const names = hosts.map((h) => (net.isIP(h) ? tlv(0x87, ipBytes(h)) : tlv(0x82, Buffer.from(h))));
  const tbs = seq(
    tlv(0xa0, tlv(0x02, Buffer.from([2]))), tlv(0x02, serial), algo, who,
    seq(time(new Date(now.getTime() - 86_400_000)), time(new Date(now.getTime() + DAYS * 86_400_000))), who,
    publicKey.export({ type: 'spki', format: 'der' }),
    tlv(0xa3, seq(
      ext(oid(2, 5, 29, 17), seq(...names)),
      ext(oid(2, 5, 29, 19), seq(), true), // no es una autoridad: no puede firmar otros
      ext(oid(2, 5, 29, 37), seq(oid(1, 3, 6, 1, 5, 5, 7, 3, 1))), // solo servidor web
    )),
  );
  return { cert: pem(seq(tbs, algo, bits(sign('sha256', tbs, privateKey)))), key: privateKey.export({ type: 'pkcs8', format: 'pem' }) };
}

/** Lee el certificado de `<datos>/https`. Si no hay, lo crea; el propio se renueva solo y uno ajeno no se toca nunca. */
export function loadCert(dataDir, extra = [], now = new Date()) {
  const dir = path.join(dataDir, 'https'), files = [path.join(dir, 'cert.pem'), path.join(dir, 'key.pem')];
  const hosts = [...new Set(['localhost', '127.0.0.1', ...extra])];
  if (files.some((f) => fs.existsSync(f))) {
    const [cert, key] = files.map((f) => fs.readFileSync(f, 'utf8')), x = new X509Certificate(cert);
    if (!x.checkPrivateKey(createPrivateKey(key))) throw new Error('cert.pem y key.pem no se corresponden');
    const covers = hosts.every((h) => (net.isIP(h) ? x.checkIP(h) : x.checkHost(h)));
    if (!x.subject.includes(NAME) || (covers && new Date(x.validTo) - now > 30 * 86_400_000)) return { cert, key };
  }
  const made = selfSigned(hosts, now);
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  fs.writeFileSync(files[1], made.key, { mode: 0o600 }); fs.writeFileSync(files[0], made.cert);
  return made;
}
