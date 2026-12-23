import crypto from 'node:crypto';

export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
export const fail = (status, message) => { throw new HttpError(status, message); };
export const need = (cond, message, status = 400) => { if (!cond) fail(status, message); };
/** 128 bits aleatorios: los identificadores no se pueden adivinar. */
export const newId = () => crypto.randomBytes(16).toString('base64url');
export const now = () => new Date().toISOString();

export function text(v, name, { min = 0, max = 200, def } = {}) {
  if (v === undefined && def !== undefined) return def;
  need(typeof v === 'string', `${name}: texto obligatorio`);
  const s = v.trim();
  need(s.length >= min, min === 1 ? `${name}: no puede estar vacío` : `${name}: mínimo ${min} caracteres`);
  need(s.length <= max, `${name}: máximo ${max} caracteres`);
  return s;
}
export function num(v, name, { min = -Infinity, max = Infinity, def, integer = false } = {}) {
  if (v === undefined && def !== undefined) return def;
  need(typeof v === 'number' && Number.isFinite(v), `${name}: número obligatorio`);
  need(v >= min && v <= max, `${name}: fuera de rango (${min} a ${max})`);
  return integer ? Math.round(v) : v;
}
export function oneOf(v, name, values, def) {
  if (v === undefined && def !== undefined) return def;
  need(values.includes(v), `${name}: valor no válido`);
  return v;
}
