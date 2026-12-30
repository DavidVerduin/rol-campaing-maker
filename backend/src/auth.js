import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import { hashPassword, verifyPassword } from './lib/password.js';
import { createLimiter } from './lib/ratelimit.js';
import { fail, need, newId, now, oneOf, text } from './lib/util.js';

const COOKIE = 'rcm_session';
const sha = (t) => crypto.createHash('sha256').update(t).digest('hex');

export const publicUser = (u) => ({ id: u.id, username: u.username, displayName: u.display_name, role: u.role });
export const TOURS = ['inicio', 'campana', 'mapa', 'mesa-dm', 'mesa-jugador'];
/** Paletas de color y fondos. Los valores están en `themes.ts` y `backdrops.ts`, en `frontend/src/app/core/`. */
export const THEMES = ['tapete', 'taberna', 'cripta', 'feerico', 'infierno', 'abismo', 'pergamino', 'oceano', 'corte', 'forja', 'desierto', 'tinta', 'nieve'];
export const BACKDROPS = ['liso', 'piedra', 'panal', 'escamas', 'rombos', 'trenza', 'olas', 'madera', 'estrellas', 'runas', 'dados'];
const me = (u) => ({ ...publicUser(u), tours: JSON.parse(u.tours), theme: u.theme, backdrop: u.backdrop });

export function getSetting(db, key, def) {
  const r = db.get('SELECT value FROM settings WHERE key=?', key);
  return r ? JSON.parse(r.value) : def;
}
export const setSetting = (db, key, value) =>
  db.run('INSERT INTO settings VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', key, JSON.stringify(value));

export function checkPassword(v) {
  need(typeof v === 'string' && v.length >= 8, 'La contraseña debe tener al menos 8 caracteres');
  need(v.length <= 200, 'La contraseña es demasiado larga');
  return v;
}

/** Crea el administrador en el primer arranque. Sin ADMIN_PASSWORD se genera y se guarda en data/admin-password. */
export async function ensureAdmin(db, config) {
  if (db.get("SELECT 1 FROM users WHERE role='admin'")) return;
  const password = config.adminPassword || crypto.randomBytes(9).toString('base64url');
  db.run("INSERT INTO users(id,username,display_name,password_hash,role,created_at) VALUES (?,?,?,?,'admin',?)",
    newId(), config.adminUsername, 'Administrador', await hashPassword(password), now());
  if (!config.adminPassword && config.dataDir !== ':memory:') {
    fs.writeFileSync(path.join(config.dataDir, 'admin-password'), password + '\n', { mode: 0o600 });
    console.log('[auth] administrador creado; contraseña en admin-password dentro de la carpeta de datos');
  }
}

export function createAuth(db, config) {
  const cookie = (value, maxAge) =>
    `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${config.cookieSecure ? '; Secure' : ''}`;
  const tokenOf = (req) => new RegExp(`(?:^|;\\s*)${COOKIE}=([\\w-]+)`).exec(req.headers.cookie || '')?.[1];
  const ttl = config.sessionDays * 864e5;

  /** Usuario de la petición HTTP o del handshake de WebSocket, o null. */
  function userOf(req) {
    const t = tokenOf(req);
    if (!t) return null;
    const u = db.get('SELECT u.*, s.expires_at FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=?', sha(t));
    return u && !u.disabled && u.expires_at > Date.now() ? u : null;
  }
  function open(res, userId) {
    db.run('DELETE FROM sessions WHERE expires_at<=?', Date.now());
    const token = crypto.randomBytes(32).toString('base64url');
    db.run('INSERT INTO sessions VALUES (?,?,?)', sha(token), userId, Date.now() + ttl);
    res.setHeader('Set-Cookie', cookie(token, Math.floor(ttl / 1000)));
  }

  const requireUser = (req, _res, next) => { req.user = userOf(req) || fail(401, 'Inicia sesión para continuar'); next(); };
  const requireAdmin = (req, _res, next) => { need(req.user?.role === 'admin', 'Solo para administradores', 403); next(); };

  const logins = createLimiter({ max: config.loginMaxAttempts, windowMs: config.loginWindowMs });
  const accounts = createLimiter({ max: config.loginMaxAttempts * 10, windowMs: config.loginWindowMs });
  const signups = createLimiter({ max: config.signupMaxPerHour, windowMs: 60 * 60_000 });
  const guard = (lim, keys) => {
    const wait = Math.max(...keys.map((k) => lim.blocked(k)));
    need(!wait, `Demasiados intentos. Prueba dentro de ${Math.ceil(wait / 60)} min`, 429);
  };

  const router = Router();
  const registrationOpen = () => getSetting(db, 'registrationOpen', config.registrationOpen);

  router.get('/session', (req, res) => {
    const u = userOf(req);
    res.json({ user: u ? me(u) : null, registrationOpen: registrationOpen() });
  });

  router.post('/register', async (req, res) => {
    guard(signups, [req.ip]);
    const username = text(req.body.username, 'Usuario', { min: 3, max: 30 }).toLowerCase();
    need(/^[a-z0-9._-]+$/.test(username), 'Usuario: solo letras sin acento, números, punto y guiones');
    const displayName = text(req.body.displayName || req.body.username, 'Nombre visible', { min: 1, max: 40 });
    const password = checkPassword(req.body.password);
    need(registrationOpen() || config.validInvite?.(req.body.invite), 'El registro está cerrado. Pide un enlace de invitación a tu Dungeon Master', 403);
    signups.hit(req.ip);
    const hash = await hashPassword(password);
    need(!db.get('SELECT 1 FROM users WHERE username=?', username), 'Ese nombre de usuario ya existe', 409);
    const id = newId();
    db.run('INSERT INTO users(id,username,display_name,password_hash,created_at) VALUES (?,?,?,?,?)', id, username, displayName, hash, now());
    open(res, id);
    res.status(201).json({ user: me(db.get('SELECT * FROM users WHERE id=?', id)) });
  });

  router.post('/login', async (req, res) => {
    const username = String(req.body.username ?? '').trim().toLowerCase().slice(0, 60);
    // Por origen, y por usuario con más margen: así un tercero no deja fuera a nadie con unos pocos fallos.
    const ip = `ip:${req.ip}`, user = `user:${username}`;
    guard(logins, [ip]); guard(accounts, [user]);
    // Se cuenta antes de comprobar: si no, muchas peticiones a la vez se saltarían el límite.
    logins.hit(ip); accounts.hit(user);
    const u = db.get('SELECT * FROM users WHERE username=?', username);
    const ok = await verifyPassword(String(req.body.password ?? '').slice(0, 200), u?.password_hash);
    if (!ok) fail(401, 'Usuario o contraseña incorrectos');
    need(!u.disabled, 'Esta cuenta está desactivada', 403);
    logins.reset(ip); accounts.reset(user);
    open(res, u.id);
    res.json({ user: me(u) });
  });

  router.post('/logout', (req, res) => {
    const t = tokenOf(req);
    if (t) db.run('DELETE FROM sessions WHERE token_hash=?', sha(t));
    res.setHeader('Set-Cookie', cookie('', 0));
    res.json({ ok: true });
  });

  router.patch('/me', requireUser, async (req, res) => {
    if (req.body.displayName !== undefined)
      db.run('UPDATE users SET display_name=? WHERE id=?', text(req.body.displayName, 'Nombre visible', { min: 1, max: 40 }), req.user.id);
    if (req.body.password !== undefined) {
      const key = `pw:${req.user.id}`;
      guard(logins, [key]); logins.hit(key);
      if (!(await verifyPassword(String(req.body.currentPassword ?? ''), req.user.password_hash))) {
        fail(403, 'La contraseña actual no es correcta');
      }
      logins.reset(key);
      db.run('UPDATE users SET password_hash=? WHERE id=?', await hashPassword(checkPassword(req.body.password)), req.user.id);
      db.run('DELETE FROM sessions WHERE user_id=?', req.user.id); // cierra las demás sesiones
      open(res, req.user.id);
    }
    if (req.body.tours !== undefined) {
      need(Array.isArray(req.body.tours) && req.body.tours.every((x) => TOURS.includes(x)), 'Tutorial desconocido');
      db.run('UPDATE users SET tours=? WHERE id=?', JSON.stringify([...new Set(req.body.tours)]), req.user.id);
    }
    if (req.body.theme !== undefined || req.body.backdrop !== undefined)
      db.run('UPDATE users SET theme=?, backdrop=? WHERE id=?', oneOf(req.body.theme, 'Paleta', THEMES, req.user.theme), oneOf(req.body.backdrop, 'Fondo', BACKDROPS, req.user.backdrop), req.user.id);
    res.json({ user: me(db.get('SELECT * FROM users WHERE id=?', req.user.id)) });
  });

  return { router, requireUser, requireAdmin, userOf, registrationOpen };
}
