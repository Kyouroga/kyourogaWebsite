CREATE TABLE organization_announcements (
  id TEXT PRIMARY KEY NOT NULL,
  author_id TEXT NOT NULL REFERENCES organization_members(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX organization_announcements_created_at_idx
  ON organization_announcements (created_at);

CREATE TABLE organization_announcement_recipients (
  announcement_id TEXT NOT NULL REFERENCES organization_announcements(id) ON DELETE CASCADE,
  member_id TEXT NOT NULL REFERENCES organization_members(id) ON DELETE CASCADE,
  read_at TEXT,
  PRIMARY KEY (announcement_id, member_id)
);

CREATE INDEX organization_announcement_recipients_member_idx
  ON organization_announcement_recipients (member_id, announcement_id);
