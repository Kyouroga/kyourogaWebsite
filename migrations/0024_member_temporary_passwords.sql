ALTER TABLE organization_members
ADD COLUMN password_reset_required INTEGER NOT NULL DEFAULT 0 CHECK (password_reset_required IN (0, 1));

CREATE TABLE organization_member_security_events_new (
  id TEXT PRIMARY KEY NOT NULL,
  member_id TEXT NOT NULL REFERENCES organization_members(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (event_type IN ('signed_in', 'login_failed', 'password_changed', 'password_reset', 'sessions_revoked')),
  user_agent TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

INSERT INTO organization_member_security_events_new (id, member_id, event_type, user_agent, created_at)
SELECT id, member_id, event_type, user_agent, created_at
FROM organization_member_security_events;

DROP TABLE organization_member_security_events;
ALTER TABLE organization_member_security_events_new RENAME TO organization_member_security_events;

CREATE INDEX organization_member_security_events_member_created_idx
  ON organization_member_security_events (member_id, created_at DESC);
