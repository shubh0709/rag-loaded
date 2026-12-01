"""Source provenance and active-version indexing behavior."""

import os
from uuid import uuid4

import psycopg
import pytest
from fastapi.testclient import TestClient

from app.indexing import index_page, prepare_page
from app.main import app
from tests.db_rows import required_row


def test_storage_page_keeps_structure_and_chunk_offsets():
    page = prepare_page(
        "<h1>Release</h1><p>Ship the search service.</p>"
        "<ul><li>Check grants</li><li>Publish citations</li></ul>"
        "<table><tr><th>Gate</th><th>Result</th></tr>"
        "<tr><td>ACL</td><td>Pass</td></tr></table>"
        "<pre><code>print('ready')</code></pre>"
    )
    assert page.text == (
        "Release\nShip the search service.\n- Check grants\n- Publish citations\n"
        "Gate | Result\nACL | Pass\nprint('ready')"
    )
    assert [block.kind for block in page.blocks] == [
        "heading",
        "paragraph",
        "list_item",
        "list_item",
        "table_row",
        "table_row",
        "code",
    ]
    assert page.chunks
    assert all(page.text[c.start : c.end] == c.text for c in page.chunks)
    assert all(c.heading_path == ("Release",) for c in page.chunks)


def test_long_block_is_bounded_and_unsafe_markup_is_excluded():
    words = " ".join(f"word{i}" for i in range(1100))
    page = prepare_page(f"<h2>Guide</h2><p>{words}</p><script>secret()</script>")
    assert "secret" not in page.text
    assert len(page.chunks) >= 3
    assert all(chunk.token_count <= 500 for chunk in page.chunks)
    assert all(page.text[chunk.start : chunk.end] == chunk.text for chunk in page.chunks)


def test_confluence_table_cells_and_sparse_heading_levels():
    page = prepare_page(
        "<h2>Alpha</h2><table><tr><td><p>Cell A</p></td>"
        "<td><p>Cell B</p></td></tr></table><h2>Beta</h2><p>Later</p>"
    )
    assert page.text == "Alpha\nCell A | Cell B\nBeta\nLater"
    assert [chunk.heading_path for chunk in page.chunks] == [("Alpha",), ("Beta",)]


@pytest.mark.skipif(not os.getenv("DATABASE_URL"), reason="Postgres integration")
def test_version_switch_is_atomic_and_only_active_chunks_are_searchable(monkeypatch):
    from app.config import get_settings

    monkeypatch.setenv("APP_SECRET_KEY", "fixture-encryption-key-at-least-32-characters")
    get_settings.cache_clear()
    with TestClient(app) as client:
        assert (
            client.post(
                "/api/register",
                json={
                    "email": f"index-{uuid4().hex}@example.test",
                    "password": "long-password-123",
                    "workspace_name": "Index fixture",
                },
            ).status_code
            == 201
        )
        with psycopg.connect(os.environ["DATABASE_URL"]) as setup, setup.cursor() as cur:
            cur.execute(
                "SELECT workspace_id, user_id FROM sessions ORDER BY expires_at DESC LIMIT 1"
            )
            tenant_id, user_id = required_row(cur)
            connection_id = uuid4()
            cur.execute(
                """INSERT INTO connections
                (id, tenant_id, user_id, product, cloud_id, site_name, site_url,
                 access_cipher, refresh_cipher, access_expires_at)
                VALUES (%s, %s, %s, 'confluence', 'site-a', 'Site A',
                'https://a.atlassian.net', 'x', 'y', now() + interval '1 hour')""",
                (connection_id, tenant_id, user_id),
            )
            cur.execute(
                """INSERT INTO imported_pages
                (tenant_id, connection_id, page_id, space_id, version, title, body_cipher)
                VALUES (%s, %s, '42', '10', 1, 'Page', 'x')""",
                (tenant_id, connection_id),
            )
            index_page(
                cur,
                tenant_id,
                connection_id,
                "42",
                1,
                "Page",
                prepare_page("<h2>Old</h2><p>obsoleteword</p>"),
            )

        observer = psycopg.connect(os.environ["DATABASE_URL"])
        try:
            with psycopg.connect(os.environ["DATABASE_URL"]) as writer, writer.cursor() as cur:
                cur.execute(
                    """UPDATE imported_pages SET version = 2 WHERE tenant_id = %s
                    AND connection_id = %s AND page_id = '42'""",
                    (tenant_id, connection_id),
                )
                index_page(
                    cur,
                    tenant_id,
                    connection_id,
                    "42",
                    2,
                    "Page",
                    prepare_page("<h2>New</h2><p>currentword</p>"),
                )
                with observer.cursor() as reader:
                    reader.execute(
                        """SELECT content FROM document_chunks
                        WHERE active AND tenant_id = %s""",
                        (tenant_id,),
                    )
                    assert [row[0] for row in reader.fetchall()] == ["obsoleteword"]
            with observer.cursor() as reader:
                reader.execute(
                    """SELECT v.version, c.content, c.heading_path,
                    c.source_start, c.source_end, v.normalized_text,
                    vector_dims(c.embedding),
                    c.search_vector @@ plainto_tsquery('english', 'currentword')
                    FROM document_versions v JOIN document_chunks c ON c.document_version_id = v.id
                    WHERE v.tenant_id = %s AND c.active""",
                    (tenant_id,),
                )
                assert reader.fetchone() == (
                    2,
                    "currentword",
                    ["New"],
                    4,
                    15,
                    "New\ncurrentword",
                    384,
                    True,
                )
                reader.execute(
                    """SELECT count(*) FROM document_chunks
                    WHERE tenant_id = %s AND active AND
                    search_vector @@ plainto_tsquery('english', 'obsoleteword')""",
                    (tenant_id,),
                )
                assert required_row(reader)[0] == 0
                reader.execute("""SELECT indexname, indexdef FROM pg_indexes
                    WHERE indexname IN ('active_chunks_fts', 'active_chunks_vector')""")
                assert len([row for row in reader.fetchall() if "WHERE active" in row[1]]) == 2
        finally:
            observer.close()
