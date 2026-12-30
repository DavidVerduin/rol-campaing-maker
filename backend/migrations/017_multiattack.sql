-- Ataque múltiple de las criaturas del bestiario que ya estaban en una campaña. Solo si conservan sus ataques en el orden de serie.
UPDATE characters SET sheet = json_set(sheet, '$.multi', 3, '$.attacks[0].times', 1, '$.attacks[1].times', 2)
  WHERE kind <> 'pc' AND name IN ('Dragón rojo joven', 'Trol') AND json_extract(sheet, '$.attacks[0].name') = 'Mordisco' AND json_extract(sheet, '$.attacks[1].name') = 'Garra';
UPDATE characters SET sheet = json_set(sheet, '$.multi', 2, '$.attacks[0].times', 1, '$.attacks[1].times', 1)
  WHERE kind <> 'pc' AND name = 'Osobúho' AND json_extract(sheet, '$.attacks[0].name') = 'Pico' AND json_extract(sheet, '$.attacks[1].name') = 'Garras';
