CREATE EXTENSION IF NOT EXISTS vector;
CREATE TABLE document_versions (
    id uuid PRIMARY KEY,
    tenant_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    connection_id uuid NOT NULL REFERENCES connections(id) ON DELETE CASCADE,
    page_id text NOT NULL,
    version integer NOT NULL,
    title text NOT NULL,
    source_hash text NOT NULL,
    normalized_text text NOT NULL,
    active boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (tenant_id, id),
    UNIQUE (tenant_id, connection_id, page_id, version),
    FOREIGN KEY (tenant_id, connection_id, page_id)
        REFERENCES imported_pages(tenant_id, connection_id, page_id) ON DELETE CASCADE
);
CREATE UNIQUE INDEX one_active_document_version
    ON document_versions(tenant_id, connection_id, page_id) WHERE active;
CREATE TABLE document_chunks (
    id uuid PRIMARY KEY,
    tenant_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    document_version_id uuid NOT NULL,
    ordinal integer NOT NULL,
    heading_path text[] NOT NULL,
    source_start integer NOT NULL,
    source_end integer NOT NULL,
    token_count integer NOT NULL,
    chunker_version text NOT NULL,
    embedding_model text NOT NULL,
    content text NOT NULL,
    embedding vector(384) NOT NULL,
    search_vector tsvector GENERATED ALWAYS AS (to_tsvector('english', content)) STORED,
    active boolean NOT NULL DEFAULT false,
    UNIQUE (document_version_id, ordinal),
    FOREIGN KEY (tenant_id, document_version_id)
        REFERENCES document_versions(tenant_id, id) ON DELETE CASCADE,
    CHECK (source_start >= 0 AND source_end > source_start)
);
CREATE INDEX active_chunks_fts ON document_chunks USING gin(search_vector) WHERE active;
CREATE INDEX active_chunks_vector ON document_chunks USING hnsw(embedding vector_cosine_ops) WHERE active;
CREATE INDEX active_chunks_tenant ON document_chunks(tenant_id) WHERE active;
ALTER TABLE document_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE document_versions FORCE ROW LEVEL SECURITY;
CREATE POLICY document_versions_tenant ON document_versions USING
    (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid);
ALTER TABLE document_chunks ENABLE ROW LEVEL SECURITY;
ALTER TABLE document_chunks FORCE ROW LEVEL SECURITY;
CREATE POLICY document_chunks_tenant ON document_chunks USING
    (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON document_versions, document_chunks TO rag_app;
