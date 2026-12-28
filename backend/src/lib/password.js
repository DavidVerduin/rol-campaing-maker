import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { HttpError } from './util.js';

/** Cada cálculo cuesta a propósito unos 0,1 s y 32 MB. Van de dos en dos y con cola corta: una avalancha de intentos no deja sin sitio a lo demás. */
const AT_ONCE = 2, QUEUE = 30;
let busy = 0;
const waiting = [];
async function inTurn(fn) {
  if (busy < AT_ONCE) busy++;
  else if (waiting.length >= QUEUE) throw new HttpError(429, 'Hay demasiada gente entrando a la vez. Prueba dentro de unos segundos');
  else await new Promise((go) => waiting.push(go)); // quien termina cede su sitio
  try { return await fn(); } finally { const next = waiting.shift(); if (next) next(); else busy--; }
}

const derive = promisify(crypto.scrypt);
const scrypt = (...args) => inTurn(() => derive(...args));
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
