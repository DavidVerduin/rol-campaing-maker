-- Acciones del combate de cada escenario, para deshacer, rehacer y relanzar. `data` guarda la diferencia y cómo repetir la tirada.
CREATE TABLE history (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  scene_id TEXT NOT NULL REFERENCES scenes(id) ON DELETE CASCADE,
  undone   INTEGER NOT NULL DEFAULT 0,
  label    TEXT NOT NULL,
  data     TEXT NOT NULL
);
CREATE INDEX history_scene ON history(scene_id, id);
