CREATE TABLE import_runs (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    connection_id uuid NOT NULL REFERENCES connections(id) ON DELETE CASCADE,
    space_ids jsonb NOT NULL, space_index integer NOT NULL DEFAULT 0,
    cursor text, status text NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'running', 'rate_limited', 'completed', 'partial', 'failed', 'cancelled')),
    pages_imported integer NOT NULL DEFAULT 0, pages_failed integer NOT NULL DEFAULT 0,
    retry_count integer NOT NULL DEFAULT 0, last_error text,
    created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX one_active_import_per_connection ON import_runs(connection_id)
    WHERE status IN ('pending', 'running', 'rate_limited');
CREATE TABLE imported_pages (
    tenant_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    connection_id uuid NOT NULL REFERENCES connections(id) ON DELETE CASCADE,
    page_id text NOT NULL, space_id text NOT NULL, version integer NOT NULL,
    title text NOT NULL, body_cipher bytea NOT NULL,
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (tenant_id, connection_id, page_id)
);
CREATE TABLE import_page_outcomes (
    run_id uuid NOT NULL REFERENCES import_runs(id) ON DELETE CASCADE,
    tenant_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    page_id text NOT NULL, status text NOT NULL CHECK (status IN ('imported', 'failed')),
    error text, PRIMARY KEY (run_id, page_id)
);
ALTER TABLE import_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE import_runs FORCE ROW LEVEL SECURITY;
CREATE POLICY import_runs_tenant ON import_runs USING
    (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid);
ALTER TABLE imported_pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE imported_pages FORCE ROW LEVEL SECURITY;
CREATE POLICY imported_pages_tenant ON imported_pages USING
    (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid);
ALTER TABLE import_page_outcomes ENABLE ROW LEVEL SECURITY;
ALTER TABLE import_page_outcomes FORCE ROW LEVEL SECURITY;
CREATE POLICY import_page_outcomes_tenant ON import_page_outcomes USING
    (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON import_runs, imported_pages, import_page_outcomes TO rag_app;
