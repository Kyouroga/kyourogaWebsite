CREATE TABLE blog_posts (
  id TEXT PRIMARY KEY,
  author_id TEXT NOT NULL REFERENCES organization_members(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  excerpt TEXT NOT NULL DEFAULT '',
  content_html TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Technology',
  tags TEXT NOT NULL DEFAULT '[]',
  cover_image_url TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'pending_review', 'changes_requested', 'published', 'archived')),
  published_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX blog_posts_status_published_idx ON blog_posts (status, published_at DESC);
CREATE INDEX blog_posts_author_idx ON blog_posts (author_id, updated_at DESC);
