import { Router } from 'express';
import { checkPassword, publicUser, setSetting } from './auth.js';
import { hashPassword } from './lib/password.js';
import { need, num } from './lib/util.js';

/** Panel del administrador: usuarios, cuotas y registro. */
export function createAdminRouter({ db, config, auth, onUserChanged = () => {}, usage = () => 0 }) {
  const r = Router();
  const view = (u) => ({ ...publicUser(u), disabled: Boolean(u.disabled), quotaMb: u.quota_mb, usedBytes: usage(u.id), createdAt: u.created_at });

  r.get('/', (_req, res) => res.json({
    registrationOpen: auth.registrationOpen(),
    defaultQuotaMb: config.defaultQuotaMb,
    users: db.all('SELECT * FROM users ORDER BY created_at').map(view),
  }));

  r.patch('/settings', (req, res) => {
    need(typeof req.body.registrationOpen === 'boolean', 'registrationOpen: valor no válido');
    setSetting(db, 'registrationOpen', req.body.registrationOpen);
    res.json({ registrationOpen: req.body.registrationOpen });
  });

  r.patch('/users/:id', async (req, res) => {
    const u = db.get('SELECT * FROM users WHERE id=?', req.params.id);
    need(u, 'El usuario no existe', 404);
    const { disabled, quotaMb, password } = req.body;
    if (disabled !== undefined) {
      need(typeof disabled === 'boolean', 'disabled: valor no válido');
      need(u.id !== req.user.id, 'No puedes desactivar tu propia cuenta');
      db.run('UPDATE users SET disabled=? WHERE id=?', disabled ? 1 : 0, u.id);
    }
    if (quotaMb !== undefined)
      db.run('UPDATE users SET quota_mb=? WHERE id=?', quotaMb === null ? null : num(quotaMb, 'Cuota', { min: 0, max: 100_000, integer: true }), u.id);
    if (password !== undefined) db.run('UPDATE users SET password_hash=? WHERE id=?', await hashPassword(checkPassword(password)), u.id);
    if (disabled || password !== undefined) {
      db.run('DELETE FROM sessions WHERE user_id=?', u.id);
      onUserChanged(u.id);
    }
    res.json(view(db.get('SELECT * FROM users WHERE id=?', u.id)));
  });
  return r;
}
