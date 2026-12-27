-- Social counters shared across devices (likes / views / comments).
-- Every row is keyed by an anonymous per-device id, so each device counts
-- once and everyone sees the aggregated totals.

CREATE TABLE IF NOT EXISTS likes (
  video_id    INTEGER NOT NULL,
  device      TEXT    NOT NULL,
  created_at  INTEGER NOT NULL,
  PRIMARY KEY (video_id, device)
);

CREATE TABLE IF NOT EXISTS views (
  video_id    INTEGER NOT NULL,
  device      TEXT    NOT NULL,
  created_at  INTEGER NOT NULL,
  PRIMARY KEY (video_id, device)
);

CREATE TABLE IF NOT EXISTS comments (
  id          TEXT    PRIMARY KEY,
  video_id    INTEGER NOT NULL,
  device      TEXT    NOT NULL,
  author      TEXT    NOT NULL,
  text        TEXT    NOT NULL,
  created_at  INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS comment_likes (
  comment_id  TEXT NOT NULL,
  device      TEXT NOT NULL,
  PRIMARY KEY (comment_id, device)
);

CREATE INDEX IF NOT EXISTS idx_comments_video
  ON comments (video_id, created_at DESC);
