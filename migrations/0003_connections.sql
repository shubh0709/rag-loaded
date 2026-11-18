CREATE TABLE oauth_attempts (
    state_hash text PRIMARY KEY,
    selection_hash text UNIQUE,
    tenant_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    product text NOT NULL CHECK (product IN ('confluence', 'jira')),
    consumed_at timestamptz,
    expires_at timestamptz NOT NULL,
    access_cipher bytea,
    refresh_cipher bytea,
    access_expires_at timestamptz,
    resources jsonb
);
CREATE TABLE connections (
    id uuid PRIMARY KEY,
    tenant_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    product text NOT NULL CHECK (product IN ('confluence', 'jira')),
    cloud_id text NOT NULL,
    site_name text NOT NULL,
    site_url text NOT NULL,
    access_cipher bytea NOT NULL,
    refresh_cipher bytea NOT NULL,
    access_expires_at timestamptz NOT NULL,
    grant_status text NOT NULL DEFAULT 'active' CHECK (grant_status IN ('active', 'invalid')),
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (tenant_id, user_id, product, cloud_id)
);
ALTER TABLE oauth_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE oauth_attempts FORCE ROW LEVEL SECURITY;
CREATE POLICY oauth_attempts_tenant ON oauth_attempts USING
    (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid);
ALTER TABLE connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE connections FORCE ROW LEVEL SECURITY;
CREATE POLICY connections_tenant ON connections USING
    (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON oauth_attempts, connections TO rag_app;
