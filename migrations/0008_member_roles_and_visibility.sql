ALTER TABLE organization_members
  ADD COLUMN profile_links TEXT NOT NULL DEFAULT '[]';

ALTER TABLE organization_members
  ADD COLUMN is_admin_staff INTEGER NOT NULL DEFAULT 0 CHECK (is_admin_staff IN (0, 1));

ALTER TABLE organization_members
  ADD COLUMN is_public INTEGER NOT NULL DEFAULT 1 CHECK (is_public IN (0, 1));

UPDATE organization_members
SET
  profile_links = CASE
    WHEN EXISTS (
      SELECT 1
      FROM organization_member_profile_links links
      WHERE links.member_id = organization_members.id
    ) THEN (
      SELECT json_group_array(url)
      FROM (
        SELECT url
        FROM organization_member_profile_links links
        WHERE links.member_id = organization_members.id
        ORDER BY position
      )
    )
    ELSE json_array(
      NULLIF(website_url, ''),
      NULLIF(github_url, ''),
      NULLIF(modrinth_url, '')
    )
  END,
  is_admin_staff = CASE WHEN lower(trim(role)) = 'admin staff' THEN 1 ELSE is_admin_staff END,
  role = CASE lower(trim(role))
    WHEN 'lead developer' THEN 'Lead Developer'
    WHEN 'developer' THEN 'Developer'
    WHEN 'collaborator' THEN 'Collaborator'
    WHEN 'contributor' THEN 'Contributor'
    ELSE 'Contributor'
  END;
