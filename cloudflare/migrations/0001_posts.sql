CREATE TABLE IF NOT EXISTS posts (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 160),
  category TEXT NOT NULL CHECK (category IN ('Devotional','Blog','Prayer','News','Update','Other')),
  body TEXT NOT NULL CHECK (length(body) <= 200000),
  status TEXT NOT NULL CHECK (status IN ('draft','published','archived')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  published_at TEXT,
  revision INTEGER NOT NULL DEFAULT 1 CHECK(revision >= 1),
  CHECK (status <> 'published' OR published_at IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS posts_public_order ON posts(status, published_at DESC, id);
