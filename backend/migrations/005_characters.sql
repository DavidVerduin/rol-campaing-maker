CREATE TABLE characters (
  id          TEXT PRIMARY KEY,
  campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  owner_id    TEXT REFERENCES users(id) ON DELETE SET NULL,
  kind        TEXT NOT NULL CHECK (kind IN ('pc','npc','enemy')),
  name        TEXT NOT NULL,
  portrait_id TEXT REFERENCES assets(id) ON DELETE SET NULL,
  sheet       TEXT NOT NULL,
  created_at  TEXT NOT NULL
);
CREATE INDEX characters_campaign ON characters(campaign_id);
ALTER TABLE tokens ADD COLUMN character_id TEXT REFERENCES characters(id) ON DELETE SET NULL;
CREATE INDEX tokens_character ON tokens(character_id);
