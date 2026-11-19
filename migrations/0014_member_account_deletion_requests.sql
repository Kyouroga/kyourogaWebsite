CREATE TABLE organization_member_deletion_requests (
  id TEXT PRIMARY KEY NOT NULL,
  member_id TEXT NOT NULL UNIQUE REFERENCES organization_members(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('pending', 'scheduled', 'denied', 'canceled', 'completed')),
  requested_at TEXT NOT NULL,
  reviewed_at TEXT,
  scheduled_for TEXT,
  updated_at TEXT NOT NULL
);

CREATE INDEX organization_member_deletion_requests_status_schedule_idx
  ON organization_member_deletion_requests (status, scheduled_for);
