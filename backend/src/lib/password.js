import crypto from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(crypto.scrypt);
const OPTS = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

export async function hashPassword(plain) {
  const salt = crypto.randomBytes(16);
  const key = await scrypt(plain, salt, 32, OPTS);
  return `scrypt$${salt.toString('base64')}$${key.toString('base64')}`;
}

// Si el usuario no existe se compara con este hash para que el tiempo de respuesta no lo revele.
const dummy = hashPassword(crypto.randomBytes(12).toString('hex'));

export async function verifyPassword(plain, stored) {
  const [, salt, key] = (stored || (await dummy)).split('$');
  const got = await scrypt(plain, Buffer.from(salt, 'base64'), 32, OPTS);
  return crypto.timingSafeEqual(got, Buffer.from(key, 'base64')) && Boolean(stored);
}
