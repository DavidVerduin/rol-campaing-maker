CREATE TABLE assets (
  id         TEXT PRIMARY KEY,
  owner_id   TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind       TEXT NOT NULL CHECK (kind IN ('image','audio')),
  name       TEXT NOT NULL,
  mime       TEXT NOT NULL,
  size       INTEGER NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX assets_owner ON assets(owner_id);
ALTER TABLE campaigns ADD COLUMN cover_id TEXT REFERENCES assets(id) ON DELETE SET NULL;
