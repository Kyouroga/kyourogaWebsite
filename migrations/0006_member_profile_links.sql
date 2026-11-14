CREATE TABLE organization_member_profile_links (
  member_id TEXT NOT NULL REFERENCES organization_members(id) ON DELETE CASCADE,
  position INTEGER NOT NULL CHECK (position BETWEEN 1 AND 4),
  url TEXT NOT NULL,
  PRIMARY KEY (member_id, position)
);
