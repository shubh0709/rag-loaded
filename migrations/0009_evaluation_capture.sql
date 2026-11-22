CREATE TABLE evaluation_captures (
    id uuid PRIMARY KEY,
    tenant_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    viewer_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    conversation_id uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    trace_id text NOT NULL,
    contract_version integer NOT NULL DEFAULT 1 CHECK (contract_version = 1),
    payload jsonb NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL
);
CREATE INDEX evaluation_captures_tenant_time
    ON evaluation_captures (tenant_id, created_at DESC);
CREATE INDEX evaluation_captures_expiry ON evaluation_captures (expires_at);
ALTER TABLE evaluation_captures ENABLE ROW LEVEL SECURITY;
ALTER TABLE evaluation_captures FORCE ROW LEVEL SECURITY;
CREATE POLICY evaluation_captures_tenant ON evaluation_captures USING
    (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid);
GRANT INSERT, DELETE ON evaluation_captures TO rag_app;
