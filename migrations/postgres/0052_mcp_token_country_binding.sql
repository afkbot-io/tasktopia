-- The existing country_id anchors legacy keys but did not limit their access.
ALTER TABLE mcp_tokens ADD COLUMN restricted_to_country boolean NOT NULL DEFAULT false;
