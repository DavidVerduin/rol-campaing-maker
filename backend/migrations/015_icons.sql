-- Icono de la aplicación (sin el prefijo «ico:»). Si hay imagen subida, manda la imagen.
ALTER TABLE characters ADD COLUMN icon TEXT;
ALTER TABLE tokens ADD COLUMN icon TEXT;
-- Las criaturas del bestiario que ya estaban en una campaña reciben el suyo.
UPDATE characters SET icon = CASE name
  WHEN 'Araña gigante' THEN 'arana-gigante'
  WHEN 'Bandido' THEN 'bandido'
  WHEN 'Dragón rojo joven' THEN 'dragon-rojo-joven'
  WHEN 'Esqueleto' THEN 'esqueleto'
  WHEN 'Gnoll' THEN 'gnoll'
  WHEN 'Goblin' THEN 'goblin'
  WHEN 'Guardia' THEN 'guardia'
  WHEN 'Hobgoblin' THEN 'hobgoblin'
  WHEN 'Kóbold' THEN 'kobold'
  WHEN 'Lobo' THEN 'lobo'
  WHEN 'Minotauro' THEN 'minotauro'
  WHEN 'Necrófago' THEN 'necrofago'
  WHEN 'Ogro' THEN 'ogro'
  WHEN 'Orco' THEN 'orco'
  WHEN 'Osgo' THEN 'osgo'
  WHEN 'Osobúho' THEN 'osobuho'
  WHEN 'Rata gigante' THEN 'rata-gigante'
  WHEN 'Sectario' THEN 'sectario'
  WHEN 'Trol' THEN 'trol'
  WHEN 'Zombi' THEN 'zombi'
END WHERE kind = 'enemy';
UPDATE tokens SET icon = (SELECT icon FROM characters c WHERE c.id = tokens.character_id) WHERE kind <> 'pc';
