CREATE TABLE organization_member_login_failures (
  member_id TEXT PRIMARY KEY NOT NULL REFERENCES organization_members(id) ON DELETE CASCADE,
  window_start INTEGER NOT NULL,
  attempt_count INTEGER NOT NULL CHECK (attempt_count > 0)
);
