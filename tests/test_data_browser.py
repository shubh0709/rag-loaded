from types import SimpleNamespace
from uuid import uuid4

from fastapi.testclient import TestClient

from app.identity import Identity, current_identity
from app.main import app
from app.routers import data_browser, pages


class FakeCursor:
    def __init__(self):
        self.query = ""
        self.params = None
        self.queries = []
        self.calls = []

    def __enter__(self):
        return self

    def __exit__(self, *_args):
        return False

    def execute(self, query, params=None):
        self.query = query.as_string() if hasattr(query, "as_string") else query
        self.params = params
        self.queries.append(self.query)
        self.calls.append((self.query, params))

    def fetchone(self):
        if "tablename = %s" in self.query:
            return ("notes",) if self.params == ("notes",) else None
        if "count(*)" in self.query:
            return (42,)
        raise AssertionError(self.query)

    def fetchall(self):
        if "pg_catalog.pg_tables" in self.query:
            return [("notes",), ("users",)]
        if "information_schema.columns" in self.query:
            return [("id",), ("title",)]
        if "row_to_json" in self.query:
            assert self.params in ((25, 25), ("A note", 25, 0))
            return [({"id": 2, "title": "A note"},)]
        raise AssertionError(self.query)


class FakeConnection:
    def __init__(self, cursor):
        self.test_cursor = cursor

    def __enter__(self):
        return self

    def __exit__(self, *_args):
        return False

    def cursor(self):
        return self.test_cursor


def test_data_tab_lists_tables_and_paginates_rows(monkeypatch) -> None:
    guest = Identity(uuid4(), uuid4(), "owner", "guest@local.invalid", "My workspace")
    cursor = FakeCursor()
    monkeypatch.setattr(pages, "browser_identity", lambda request: (guest, None))

    def fake_connect(*, admin=False):
        assert admin is True
        return FakeConnection(cursor)

    monkeypatch.setattr(data_browser, "connect", fake_connect)
    app.dependency_overrides[current_identity] = lambda: guest
    try:
        with TestClient(app) as client:
            page = client.get("/data")
            popout = client.get("/data?popout=1")
            inspector_popout = client.get("/data?popout=1&panel=inspector")
            overview_popout = client.get("/data?popout=1&panel=overview")
            relationships_popout = client.get("/data?popout=1&panel=relationships")
            invalid_panel = client.get("/data?popout=1&panel=unknown")
            tables = client.get("/api/dev/data/tables")
            rows = client.get("/api/dev/data/tables/notes?page=2")
            searched = client.get("/api/dev/data/tables/notes?search=A%20note")
            missing = client.get("/api/dev/data/tables/does_not_exist")
            invalid = client.get("/api/dev/data/tables/notes?page_size=101")
    finally:
        app.dependency_overrides.clear()

    assert page.status_code == 200
    assert 'href="/data"' in page.text
    assert popout.status_code == 200
    assert 'class="schema-popout"' in popout.text
    assert 'js/data.js' not in popout.text
    assert inspector_popout.status_code == 200
    assert 'schema-panel-inspector' in inspector_popout.text
    assert 'id="schema-panel-window-close"' not in page.text
    assert 'schema-panel-overview' in overview_popout.text
    assert 'schema-panel-relationships' in relationships_popout.text
    assert invalid_panel.status_code == 404
    assert tables.json() == {"tables": ["notes", "users"]}
    assert tables.headers["cache-control"] == "no-store"
    assert rows.json() == {
        "table": "notes", "columns": ["id", "title"],
        "rows": [{"id": 2, "title": "A note"}], "total": 42,
        "search": "", "page": 2, "page_size": 25,
    }
    assert searched.json()["search"] == "A note"
    assert any(
        "jsonb_each_text" in query and params == ("A note",)
        for query, params in cursor.calls
    )
    assert any('public."notes"' in query for query in cursor.queries)
    assert missing.status_code == 404
    assert invalid.status_code == 422


def test_data_browser_is_unavailable_outside_development(monkeypatch) -> None:
    monkeypatch.setattr(data_browser, "get_settings", lambda: SimpleNamespace(app_env="production"))
    monkeypatch.setattr(pages, "settings", SimpleNamespace(app_env="production"))
    with TestClient(app) as client:
        assert client.get("/data").status_code == 404
        assert client.get("/api/dev/data/tables").status_code == 404
        assert client.get("/api/dev/data/schema").status_code == 404


def test_schema_includes_composite_foreign_keys_and_index_definitions(monkeypatch) -> None:
    guest = Identity(uuid4(), uuid4(), "owner", "guest@local.invalid", "My workspace")
    class SchemaCursor(FakeCursor):
        def fetchall(self):
            if "information_schema.columns" in self.query:
                return [
                    ("document_versions", "tenant_id", "uuid", "uuid", "NO", None, 1),
                    ("document_versions", "id", "uuid", "uuid", "NO", None, 2),
                    ("document_chunks", "tenant_id", "uuid", "uuid", "NO", None, 1),
                    ("document_chunks", "document_version_id", "uuid", "uuid", "NO", None, 2),
                    ("document_chunks", "embedding", "USER-DEFINED", "vector", "NO", None, 3),
                ]
            if "pg_constraint" in self.query:
                return [
                    ("document_chunks_tenant_id_document_version_id_fkey", "f", "document_chunks",
                     ["tenant_id", "document_version_id"], "document_versions", ["tenant_id", "id"],
                     "FOREIGN KEY (tenant_id, document_version_id) REFERENCES document_versions(tenant_id, id) ON DELETE CASCADE"),
                ]
            if "pg_indexes" in self.query:
                return [("document_chunks", "active_chunks_vector",
                         "CREATE INDEX active_chunks_vector ON public.document_chunks USING hnsw (embedding vector_cosine_ops) WHERE active")]
            raise AssertionError(self.query)

    cursor = SchemaCursor()
    monkeypatch.setattr(data_browser, "connect", lambda *, admin=False: FakeConnection(cursor))
    app.dependency_overrides[current_identity] = lambda: guest
    try:
        with TestClient(app) as client:
            response = client.get("/api/dev/data/schema")
    finally:
        app.dependency_overrides.clear()
    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"
    chunks = next(table for table in response.json()["tables"] if table["name"] == "document_chunks")
    assert chunks["columns"][2]["type"] == "vector"
    assert chunks["constraints"][0]["columns"] == ["tenant_id", "document_version_id"]
    assert chunks["constraints"][0]["referenced_columns"] == ["tenant_id", "id"]
    assert "hnsw" in chunks["indexes"][0]["definition"]
