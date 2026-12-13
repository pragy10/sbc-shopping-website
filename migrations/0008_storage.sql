-- Storage meter: the size of every photo file saved (photos + thumbnails in KV/R2),
-- and a daily count of KV writes and deletes (free plan: 1,000 of each a day).
CREATE TABLE stored_files (
  key TEXT PRIMARY KEY,
  bytes INTEGER NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE storage_ops (
  day TEXT PRIMARY KEY,           -- UTC date, matches Cloudflare's daily reset
  writes INTEGER NOT NULL DEFAULT 0,
  deletes INTEGER NOT NULL DEFAULT 0
);
