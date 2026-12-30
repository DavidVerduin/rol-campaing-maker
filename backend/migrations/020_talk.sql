-- Un escenario puede ser un mapa ('map') o un diálogo ('talk'). En un diálogo las fichas son los participantes y el mapa, el fondo.
ALTER TABLE scenes ADD COLUMN kind TEXT NOT NULL DEFAULT 'map';
-- Ficha que está hablando. Sin clave ajena: si se borra, no habla nadie.
ALTER TABLE scenes ADD COLUMN speaker TEXT;
