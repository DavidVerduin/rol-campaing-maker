CREATE TABLE scenes (
  id          TEXT PRIMARY KEY,
  campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  notes       TEXT NOT NULL DEFAULT '',
  map_id      TEXT REFERENCES assets(id) ON DELETE SET NULL,
  width       INTEGER NOT NULL,
  height      INTEGER NOT NULL,
  grid        TEXT NOT NULL,
  sort        INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL
);
CREATE INDEX scenes_campaign ON scenes(campaign_id);
ALTER TABLE campaigns ADD COLUMN active_scene_id TEXT REFERENCES scenes(id) ON DELETE SET NULL;
CREATE TABLE tokens (
  id         TEXT PRIMARY KEY,
  scene_id   TEXT NOT NULL REFERENCES scenes(id) ON DELETE CASCADE,
  kind       TEXT NOT NULL CHECK (kind IN ('pc','npc','enemy')),
  name       TEXT NOT NULL,
  image_id   TEXT REFERENCES assets(id) ON DELETE SET NULL,
  x          REAL NOT NULL,
  y          REAL NOT NULL,
  size       REAL NOT NULL DEFAULT 1,
  hidden     INTEGER NOT NULL DEFAULT 0,
  bars       TEXT NOT NULL DEFAULT '[]',
  conditions TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL
);
CREATE INDEX tokens_scene ON tokens(scene_id);
