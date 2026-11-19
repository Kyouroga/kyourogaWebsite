ALTER TABLE organization_members
  ADD COLUMN avatar_source TEXT NOT NULL DEFAULT '';

ALTER TABLE organization_members
  ADD COLUMN avatar_key TEXT NOT NULL DEFAULT '';

ALTER TABLE organization_members
  ADD COLUMN discord_user_id TEXT NOT NULL DEFAULT '';

ALTER TABLE organization_members
  ADD COLUMN discord_avatar_hash TEXT NOT NULL DEFAULT '';

CREATE TABLE organization_member_oauth_states (
  state_hash TEXT PRIMARY KEY NOT NULL,
  member_id TEXT NOT NULL REFERENCES organization_members(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL
);

CREATE INDEX organization_member_oauth_states_expires_at_idx
  ON organization_member_oauth_states (expires_at);
