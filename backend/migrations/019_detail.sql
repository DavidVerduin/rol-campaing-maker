-- Imagen de detalle: un medio subido o una lámina de la aplicación (sin el prefijo «det:»). Sin ninguna de las dos se deduce de la ficha.
ALTER TABLE characters ADD COLUMN detail_id TEXT REFERENCES assets(id) ON DELETE SET NULL;
ALTER TABLE characters ADD COLUMN detail_icon TEXT;
ALTER TABLE tokens ADD COLUMN detail_id TEXT REFERENCES assets(id) ON DELETE SET NULL;
ALTER TABLE tokens ADD COLUMN detail_icon TEXT;
