CREATE TABLE removed_pages (
    tenant_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    connection_id uuid NOT NULL REFERENCES connections(id) ON DELETE CASCADE,
    page_id text NOT NULL,
    removed_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (tenant_id, connection_id, page_id)
);
ALTER TABLE removed_pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE removed_pages FORCE ROW LEVEL SECURITY;
CREATE POLICY removed_pages_tenant ON removed_pages USING
    (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON removed_pages TO rag_app;
CREATE TABLE sync_schedules (
    tenant_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    connection_id uuid PRIMARY KEY REFERENCES connections(id) ON DELETE CASCADE,
    space_ids jsonb NOT NULL,
    next_run_at timestamptz NOT NULL
);
ALTER TABLE sync_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE sync_schedules FORCE ROW LEVEL SECURITY;
CREATE POLICY sync_schedules_tenant ON sync_schedules USING
    (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON sync_schedules TO rag_app;
CREATE INDEX sync_schedules_due ON sync_schedules(next_run_at);
