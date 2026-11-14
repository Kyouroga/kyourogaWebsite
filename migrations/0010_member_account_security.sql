ALTER TABLE organization_members ADD COLUMN totp_secret TEXT;
ALTER TABLE organization_members ADD COLUMN totp_last_step INTEGER NOT NULL DEFAULT 0;

ALTER TABLE organization_member_sessions ADD COLUMN user_agent TEXT NOT NULL DEFAULT '';
ALTER TABLE organization_member_sessions ADD COLUMN last_seen_at TEXT NOT NULL DEFAULT '';

CREATE TABLE organization_member_recovery_codes (
  member_id TEXT NOT NULL REFERENCES organization_members(id) ON DELETE CASCADE,
  code_hash TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (member_id, code_hash)
);

CREATE TABLE organization_member_security_events (
  id TEXT PRIMARY KEY NOT NULL,
  member_id TEXT NOT NULL REFERENCES organization_members(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (event_type IN ('signed_in', 'password_changed', 'two_factor_enabled', 'two_factor_disabled', 'sessions_revoked')),
  user_agent TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE INDEX organization_member_security_events_member_created_idx
  ON organization_member_security_events (member_id, created_at DESC);
