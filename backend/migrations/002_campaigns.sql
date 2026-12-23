CREATE TABLE campaigns (
  id          TEXT PRIMARY KEY,
  owner_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  invite_code TEXT NOT NULL UNIQUE,
  created_at  TEXT NOT NULL
);
CREATE INDEX campaigns_owner ON campaigns(owner_id);
-- El DM es owner_id; aquí solo están los jugadores.
CREATE TABLE members (
  campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  joined_at   TEXT NOT NULL,
  PRIMARY KEY (campaign_id, user_id)
);
CREATE INDEX members_user ON members(user_id);
