CREATE TABLE keycloak_bindings (
    issuer TEXT NOT NULL,
    subject VARCHAR(255) NOT NULL,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    PRIMARY KEY (issuer, subject),
    UNIQUE (issuer, user_id)
);

CREATE TABLE keycloak_flows (
    id VARCHAR(64) PRIMARY KEY,
    browser VARCHAR(64) NOT NULL,
    policy VARCHAR(64) NOT NULL,
    phase VARCHAR(8) NOT NULL,
    target TEXT NOT NULL DEFAULT '/',
    nonce VARCHAR(64) NOT NULL DEFAULT '',
    verifier VARCHAR(64) NOT NULL DEFAULT '',
    subject VARCHAR(255),
    expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX keycloak_flows_expires_at ON keycloak_flows(expires_at);
