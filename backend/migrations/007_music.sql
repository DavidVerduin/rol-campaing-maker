CREATE TABLE tracks (
  id          TEXT PRIMARY KEY,
  campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  scene_id    TEXT REFERENCES scenes(id) ON DELETE CASCADE, -- NULL: sirve para toda la campaña
  asset_id    TEXT REFERENCES assets(id) ON DELETE CASCADE,
  uri         TEXT, -- spotify:tipo:id
  title       TEXT NOT NULL,
  created_at  TEXT NOT NULL,
  CHECK ((asset_id IS NULL) <> (uri IS NULL))
);
CREATE INDEX tracks_campaign ON tracks(campaign_id);
-- Qué suena: {trackId, playing, pos (s), at (ms)}
ALTER TABLE campaigns ADD COLUMN music TEXT;
