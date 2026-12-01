"""Tenant-scoped hybrid retrieval with live viewer authorization before reranking."""

import re
from datetime import UTC, datetime
from urllib.parse import quote

import httpx
from cryptography.fernet import InvalidToken
from fastapi import HTTPException

from app import connections, indexing, operations
from app.database import connect
from app.identity import Identity, tenant_context

CANDIDATE_LIMIT = 50
RRF_K = 60


def http_client() -> httpx.Client:
    return httpx.Client(timeout=5)


def rerank(query: str, candidates: list[dict]) -> list[dict]:
    """Local, deterministic rerank adapter; receives authorized text only."""
    words = set(query.casefold().split())
    return sorted(
        candidates,
        key=lambda item: (
            -sum(word in item["content"].casefold() for word in words),
            -item["fusion_score"],
            item["page_id"],
        ),
    )


def rerank_exact_terms(query: str, candidates: list[dict]) -> list[dict]:
    """Experimental reranker: count whole query terms in authorized content.

    Keep fusion order as a deterministic tie break. This function receives only
    the post-permission candidate list, just like the shipped reranker.
    """
    terms = set(re.findall(r"\b\w+\b", query.casefold()))

    def matching_terms(item: dict) -> int:
        content_terms = set(re.findall(r"\b\w+\b", item["content"].casefold()))
        return len(terms & content_terms)

    return sorted(
        candidates,
        key=lambda item: (-matching_terms(item), -item["fusion_score"], item["page_id"]),
    )


def _candidates(identity: Identity, query: str, cloud_ids: list[str] | None) -> list[dict]:
    with operations.span("query_embedding", input_chars=len(query)):
        vector = indexing.embed(query)
    where = """c.active AND v.active AND c.tenant_id = %s AND v.tenant_id = %s
        AND s.tenant_id = %s AND s.product = 'confluence' AND s.grant_status = 'active'
        AND NOT EXISTS (SELECT 1 FROM removed_pages r WHERE r.tenant_id = c.tenant_id
            AND r.connection_id = v.connection_id AND r.page_id = v.page_id)"""
    params: list[object] = [identity.workspace_id] * 3
    if cloud_ids is not None:
        where += " AND s.cloud_id = ANY(%s)"
        params.append(cloud_ids)
    columns = """c.id, v.page_id, v.title, v.version, c.heading_path,
        c.source_start, c.source_end, c.content, s.cloud_id, s.site_url,
        p.updated_at, p.source_modified_at"""
    join = """FROM document_chunks c JOIN document_versions v ON v.id = c.document_version_id
        JOIN connections s ON s.id = v.connection_id
        JOIN imported_pages p ON p.tenant_id = v.tenant_id
            AND p.connection_id = v.connection_id AND p.page_id = v.page_id"""
    with connect() as conn, conn.cursor() as cur:
        tenant_context(cur, identity)
        with operations.span("lexical_search", candidate_limit=CANDIDATE_LIMIT):
            cur.execute(
                f"SELECT {columns} {join} WHERE {where} "
                "AND c.search_vector @@ plainto_tsquery('english', %s) "
                "ORDER BY ts_rank_cd(c.search_vector, plainto_tsquery('english', %s)) DESC, c.id "
                "LIMIT %s",
                (*params, query, query, CANDIDATE_LIMIT),
            )
            lexical = cur.fetchall()
        with operations.span("vector_search", candidate_limit=CANDIDATE_LIMIT):
            cur.execute(
                f"SELECT {columns} {join} WHERE {where} "
                "AND c.embedding_model = %s "
                "ORDER BY c.embedding <=> %s::vector, c.id LIMIT %s",
                (*params, indexing.EMBEDDING_MODEL, vector, CANDIDATE_LIMIT),
            )
            semantic = cur.fetchall()
    operations.event("candidate_result", lexical=len(lexical), semantic=len(semantic))

    fused: dict = {}
    for branch in (lexical, semantic):
        for rank, row in enumerate(branch, 1):
            item = fused.setdefault(
                row[0],
                dict(
                    page_id=row[1],
                    chunk_id=str(row[0]),
                    title=row[2],
                    version=row[3],
                    heading_path=row[4],
                    source_start=row[5],
                    source_end=row[6],
                    content=row[7],
                    cloud_id=row[8],
                    site_url=row[9],
                    indexed_at=row[10],
                    modified_at=row[11],
                    fusion_score=0.0,
                ),
            )
            item["fusion_score"] += 1 / (RRF_K + rank)
    return sorted(fused.values(), key=lambda item: -item["fusion_score"])


def _viewer_grant_rows(identity: Identity) -> list[tuple]:
    with connect() as conn, conn.cursor() as cur:
        tenant_context(cur, identity)
        cur.execute(
            """SELECT id, cloud_id, access_cipher, access_expires_at FROM connections
               WHERE tenant_id = %s AND user_id = %s AND product = 'confluence'
               AND grant_status = 'active'""",
            (identity.workspace_id, identity.user_id),
        )
        return cur.fetchall()


def _viewer_grants(identity: Identity) -> dict[str, bytes]:
    rows = _viewer_grant_rows(identity)
    now = datetime.now(UTC)
    expired = [connection_id for connection_id, _, _, expires_at in rows if expires_at <= now]
    renewed = False
    for connection_id in expired:
        try:
            connections.refresh(identity, connection_id)
            renewed = True
        except HTTPException:
            continue
    if renewed:
        rows = _viewer_grant_rows(identity)
        now = datetime.now(UTC)
    return {cloud_id: encrypted for _, cloud_id, encrypted, expires_at in rows if expires_at > now}


def has_viewer_grant(identity: Identity) -> bool:
    return bool(_viewer_grants(identity))


def visible_pages(
    identity: Identity, pages: set[tuple[str, str, int]]
) -> set[tuple[str, str, int]]:
    """Recheck live access and active source versions before returning answer text."""
    if not pages:
        return set()
    with connect() as conn, conn.cursor() as cur:
        tenant_context(cur, identity)
        cur.execute(
            """SELECT s.cloud_id, v.page_id, v.version FROM document_versions v
               JOIN connections s ON s.id = v.connection_id
               WHERE v.tenant_id = %s AND v.active AND s.grant_status = 'active'
               AND s.cloud_id = ANY(%s) AND v.page_id = ANY(%s)
               AND NOT EXISTS (SELECT 1 FROM removed_pages r
                   WHERE r.tenant_id = v.tenant_id AND r.connection_id = v.connection_id
                   AND r.page_id = v.page_id)""",
            (identity.workspace_id, list({p[0] for p in pages}), list({p[1] for p in pages})),
        )
        active = set(cur.fetchall()) & pages
    grants = _viewer_grants(identity)
    tokens = {}
    for cloud_id in {cloud_id for cloud_id, _, _ in active}:
        if cloud_id in grants:
            try:
                tokens[cloud_id] = connections.cipher().decrypt(grants[cloud_id]).decode()
            except (InvalidToken, ValueError, TypeError, UnicodeDecodeError):
                pass
    return {
        (cloud_id, page_id, version)
        for cloud_id, page_id, version in active
        if cloud_id in tokens and _can_view(cloud_id, page_id, tokens[cloud_id])
    }


def _can_view(cloud_id: str, page_id: str, token: str) -> bool:
    url = (
        "https://api.atlassian.com/ex/confluence/"
        f"{quote(cloud_id, safe='')}/wiki/api/v2/pages/{quote(page_id, safe='')}"
    )
    try:
        with http_client() as client:
            with operations.span("atlassian_permission_http"):
                response = client.get(url, headers={"Authorization": f"Bearer {token}"})
        if response.status_code != 200:
            return False
        page = response.json()
        return page.get("id") == page_id and page.get("status") == "current"
    except (httpx.HTTPError, ValueError, AttributeError):
        return False


def retrieve(identity: Identity, query: str, cloud_ids: list[str] | None = None) -> list[dict]:
    from app import evaluation_capture

    with operations.span("candidates"):
        candidates = _candidates(identity, query, cloud_ids)
    grants = _viewer_grants(identity)
    checked: dict[tuple[str, str], bool] = {}
    tokens: dict[str, str] = {}
    authorized = []
    with operations.span("permission_checks"):
        for item in candidates:
            cloud_id, page_id = item["cloud_id"], item["page_id"]
            if cloud_id not in grants:
                continue
            if cloud_id not in tokens:
                try:
                    tokens[cloud_id] = connections.cipher().decrypt(grants[cloud_id]).decode()
                except (InvalidToken, ValueError, TypeError, UnicodeDecodeError):
                    continue
            key = (cloud_id, page_id)
            if key not in checked:
                checked[key] = _can_view(cloud_id, page_id, tokens[cloud_id])
            if checked[key]:
                authorized.append(item)
    operations.event("permission_result", checked=len(checked), authorized=len(authorized))
    capture = evaluation_capture.current.get()
    if capture is not None:
        capture["authorized_sources"] = [
            {"cloud_id": cloud, "page_id": page}
            for cloud, page in sorted({(item["cloud_id"], item["page_id"]) for item in authorized})
        ]
        capture["reranker_input"] = [evaluation_capture.source(item) for item in authorized]
    with operations.span("rerank"):
        ranked = rerank(query, authorized)
    # One result per page gives diverse evidence and avoids duplicate source text.
    seen = set()
    results = []
    for item in ranked:
        key = (item["cloud_id"], item["page_id"])
        if key not in seen:
            seen.add(key)
            results.append({k: v for k, v in item.items() if k != "fusion_score"})
        if len(results) == 10:
            break
    if capture is not None:
        capture["ranked"] = [evaluation_capture.source(item) for item in results]
    return results
