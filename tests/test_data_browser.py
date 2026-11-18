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
            tables = client.get("/api/dev/data/tables")
            rows = client.get("/api/dev/data/tables/notes?page=2")
            searched = client.get("/api/dev/data/tables/notes?search=A%20note")
            missing = client.get("/api/dev/data/tables/does_not_exist")
            invalid = client.get("/api/dev/data/tables/notes?page_size=101")
    finally:
        app.dependency_overrides.clear()

    assert page.status_code == 200
    assert 'href="/data"' in page.text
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
