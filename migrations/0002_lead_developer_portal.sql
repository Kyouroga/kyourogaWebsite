CREATE TABLE lead_developers (
  id TEXT PRIMARY KEY NOT NULL,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TEXT NOT NULL
);

CREATE TABLE lead_sessions (
  token_hash TEXT PRIMARY KEY NOT NULL,
  developer_id TEXT NOT NULL REFERENCES lead_developers(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE INDEX lead_sessions_expires_at_idx ON lead_sessions (expires_at);

CREATE TABLE idea_replies (
  id TEXT PRIMARY KEY NOT NULL,
  idea_id TEXT NOT NULL REFERENCES ideas(id) ON DELETE CASCADE,
  developer_id TEXT NOT NULL REFERENCES lead_developers(id),
  body TEXT NOT NULL,
  created_at TEXT NOT NULL,
  email_status TEXT NOT NULL CHECK (email_status IN ('pending', 'sent', 'failed', 'preview'))
);

CREATE INDEX idea_replies_idea_created_at_idx ON idea_replies (idea_id, created_at);
