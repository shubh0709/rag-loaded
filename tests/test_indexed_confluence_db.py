"""Opt-in read-only check of Confluence chunks already indexed in Postgres.

The query compares content inside Postgres and returns only aggregate counts.
No page text, title, tenant ID, or credential is written to a fixture or report.
"""

import os

import pytest

from app.database import connect


@pytest.mark.skipif(
    os.getenv("RAG_LOADED_DB_EVAL") != "1",
    reason="Set RAG_LOADED_DB_EVAL=1 to inspect the configured Postgres database",
)
def test_indexed_confluence_chunks_keep_source_provenance():
    with connect(admin=True) as conn, conn.cursor() as cur:
        cur.execute("SET TRANSACTION READ ONLY")
        cur.execute(
            """SELECT
                count(*) FILTER (WHERE c.active AND s.product = 'confluence'),
                count(*) FILTER (WHERE c.content <> substr(
                    v.normalized_text, c.source_start + 1,
                    c.source_end - c.source_start
                )),
                count(*) FILTER (WHERE c.active AND NOT v.active),
                count(*) FILTER (WHERE c.active AND s.product <> 'confluence')
            FROM document_chunks c
            JOIN document_versions v ON v.id = c.document_version_id
            JOIN connections s ON s.id = v.connection_id"""
        )
        active_confluence, bad_offsets, inactive_parent, wrong_product = cur.fetchone()

    assert active_confluence > 0, "No active Confluence chunks in the configured database"
    assert bad_offsets == 0, f"{bad_offsets} chunks disagree with their source offsets"
    assert inactive_parent == 0, f"{inactive_parent} active chunks have inactive versions"
    assert wrong_product == 0, f"{wrong_product} active chunks are not Confluence"
