-- El aspecto pasa de la campaña a cada cuenta. Cada uno se queda con el de su campaña más reciente, para no notar el cambio.
-- Las columnas de campaigns ya no se usan; se conservan por si hay que volver a una versión anterior.
ALTER TABLE users ADD COLUMN theme TEXT NOT NULL DEFAULT 'tapete';
ALTER TABLE users ADD COLUMN backdrop TEXT NOT NULL DEFAULT 'liso';
UPDATE users SET (theme, backdrop) = (SELECT c.theme, c.backdrop FROM campaigns c WHERE c.owner_id=users.id OR c.id IN (SELECT campaign_id FROM members WHERE user_id=users.id) ORDER BY c.created_at DESC LIMIT 1)
  WHERE EXISTS (SELECT 1 FROM campaigns c WHERE c.owner_id=users.id OR c.id IN (SELECT campaign_id FROM members WHERE user_id=users.id));
