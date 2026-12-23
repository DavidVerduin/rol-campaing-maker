CREATE TABLE rolls (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  secret INTEGER NOT NULL DEFAULT 0,
  data TEXT NOT NULL
);
CREATE INDEX rolls_campaign ON rolls(campaign_id, id);
