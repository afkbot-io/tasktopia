ALTER TABLE countries
  ADD COLUMN status text NOT NULL DEFAULT 'ACTIVE'
    CHECK (status IN ('ACTIVE', 'ARCHIVED', 'COMPLETED', 'CLOSED')),
  ADD COLUMN lifecycle_comment text,
  ADD COLUMN lifecycle_changed_at timestamptz;

ALTER TABLE cities_v3
  ADD CONSTRAINT cities_v3_lifecycle_status CHECK (status IN ('ACTIVE', 'ARCHIVED', 'COMPLETED', 'CLOSED')),
  ADD COLUMN lifecycle_comment text,
  ADD COLUMN lifecycle_changed_at timestamptz;

CREATE TABLE country_creation_requests_v1 (
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  idempotency_key text NOT NULL,
  request_hash text NOT NULL,
  country_id text REFERENCES countries(id) ON DELETE SET NULL,
  PRIMARY KEY (user_id, idempotency_key)
);
