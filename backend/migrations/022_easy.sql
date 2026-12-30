-- Combate fácil: iniciativa de todos a la vez y ataques contados por pasos. Las campañas que ya existen siguen como estaban.
ALTER TABLE campaigns ADD COLUMN easy INTEGER NOT NULL DEFAULT 0;
