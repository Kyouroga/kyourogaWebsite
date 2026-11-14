CREATE TABLE organization_member_idea_reads (
  member_id TEXT NOT NULL REFERENCES organization_members(id) ON DELETE CASCADE,
  idea_id TEXT NOT NULL REFERENCES ideas(id) ON DELETE CASCADE,
  read_at TEXT NOT NULL,
  PRIMARY KEY (member_id, idea_id)
);

CREATE INDEX organization_member_idea_reads_member_idx
  ON organization_member_idea_reads (member_id, idea_id);
