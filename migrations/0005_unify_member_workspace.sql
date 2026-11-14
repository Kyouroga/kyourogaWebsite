INSERT INTO organization_members (
  id,
  email,
  name,
  role,
  bio,
  website_url,
  github_url,
  modrinth_url,
  public_note,
  password_salt,
  password_hash,
  is_active,
  created_at,
  updated_at
)
SELECT
  id,
  email,
  name,
  'Organization member',
  'A member of the Kyouroga organization.',
  '',
  '',
  '',
  '',
  password_salt,
  password_hash,
  is_active,
  created_at,
  created_at
FROM lead_developers
WHERE 1
ON CONFLICT(email) DO UPDATE SET
  password_salt = excluded.password_salt,
  password_hash = excluded.password_hash,
  is_active = excluded.is_active,
  updated_at = excluded.updated_at;

DROP TABLE organization_member_sessions;

CREATE TABLE organization_member_sessions (
  token_hash TEXT PRIMARY KEY NOT NULL,
  member_id TEXT NOT NULL REFERENCES organization_members(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE INDEX organization_member_sessions_expires_at_idx
  ON organization_member_sessions (expires_at);

ALTER TABLE idea_replies RENAME TO idea_replies_legacy;

CREATE TABLE idea_replies (
  id TEXT PRIMARY KEY NOT NULL,
  idea_id TEXT NOT NULL REFERENCES ideas(id) ON DELETE CASCADE,
  member_id TEXT NOT NULL REFERENCES organization_members(id),
  body TEXT NOT NULL,
  created_at TEXT NOT NULL,
  email_status TEXT NOT NULL CHECK (email_status IN ('pending', 'sent', 'failed', 'preview'))
);

INSERT INTO idea_replies (id, idea_id, member_id, body, created_at, email_status)
SELECT
  replies.id,
  replies.idea_id,
  members.id,
  replies.body,
  replies.created_at,
  replies.email_status
FROM idea_replies_legacy AS replies
JOIN lead_developers AS leads ON leads.id = replies.developer_id
JOIN organization_members AS members ON members.email = leads.email COLLATE NOCASE;

DROP TABLE idea_replies_legacy;
CREATE INDEX idea_replies_idea_created_at_idx ON idea_replies (idea_id, created_at);

DROP TABLE lead_sessions;
DROP TABLE lead_developers;
