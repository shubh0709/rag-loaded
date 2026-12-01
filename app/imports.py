"""Confluence full import with durable cursor checkpoints."""

import json
from datetime import UTC, datetime
from urllib.parse import parse_qs, quote, urlparse
from uuid import UUID, uuid4

import httpx
from fastapi import HTTPException

from app import connections, indexing, jobs, operations
from app.database import connect
from app.identity import Identity, tenant_context


def http_client() -> httpx.Client:
    return httpx.Client(timeout=20)


def _base(cloud_id: str) -> str:
    return f"https://api.atlassian.com/ex/confluence/{quote(cloud_id, safe='')}/wiki/api/v2"


def _get(cloud_id: str, token: str, path: str, cursor: str | None = None) -> httpx.Response:
    with operations.span(
        "atlassian_import_http",
        resource="pages" if "/pages" in path else "spaces",
        paginated=int(cursor is not None),
    ):
        with http_client() as client:
            return client.get(
                _base(cloud_id) + path,
                headers={"Authorization": f"Bearer {token}"},
                params={
                    "limit": 100,
                    **({"body-format": "storage"} if "/pages" in path else {}),
                    **({"cursor": cursor} if cursor else {}),
                },
            )


def _next_cursor(payload: dict, response: httpx.Response) -> str | None:
    link = payload.get("_links", {}).get("next")
    if not link:
        for part in response.headers.get("Link", "").split(","):
            if 'rel="next"' in part or "rel=next" in part:
                link = part.strip().split(";", 1)[0].strip("<>")
                break
    if not link:
        return None
    cursor = parse_qs(urlparse(link).query).get("cursor", [None])[0]
    if not cursor or len(cursor) > 2048:
        raise ValueError("Invalid Confluence cursor")
    return cursor


def _connection(identity: Identity, connection_id: UUID) -> tuple:
    with connect() as conn, conn.cursor() as cur:
        tenant_context(cur, identity)
        cur.execute(
            """SELECT cloud_id, access_cipher, access_expires_at FROM connections
               WHERE id = %s AND user_id = %s AND product = 'confluence'
                 AND grant_status = 'active'""",
            (connection_id, identity.user_id),
        )
        row = cur.fetchone()
    if not row:
        raise HTTPException(404, "Confluence connection not found")
    if row[2] <= datetime.now(UTC):
        connections.refresh(identity, connection_id)
        return _connection(identity, connection_id)
    return row


def list_spaces(identity: Identity, connection_id: UUID) -> list[dict]:
    if identity.role != "owner":
        raise HTTPException(403, "Owner required")
    cloud_id, encrypted, _ = _connection(identity, connection_id)
    token = connections.cipher().decrypt(encrypted).decode()
    spaces = []
    cursor = None
    while True:
        try:
            response = _get(cloud_id, token, "/spaces", cursor)
            if response.status_code in (401, 403):
                connections.quarantine(connection_id)
                raise HTTPException(403, "Confluence grant unavailable")
            response.raise_for_status()
            payload = response.json()
            spaces.extend(
                {"id": str(space["id"]), "key": space["key"], "name": space["name"]}
                for space in payload["results"]
            )
            next_cursor = _next_cursor(payload, response)
        except (httpx.HTTPError, ValueError, KeyError, TypeError) as exc:
            raise HTTPException(502, "Confluence spaces unavailable") from exc
        if next_cursor == cursor and next_cursor:
            raise HTTPException(502, "Confluence spaces returned a repeated cursor")
        cursor = next_cursor
        if not next_cursor:
            return spaces


def start(identity: Identity, connection_id: UUID, space_ids: list[str]) -> dict:
    if identity.role != "owner":
        raise HTTPException(403, "Owner required")
    if not space_ids or len(space_ids) > 100 or len(set(space_ids)) != len(space_ids):
        raise HTTPException(400, "Select one or more distinct spaces")
    if any(not value.isdigit() or len(value) > 20 for value in space_ids):
        raise HTTPException(400, "Invalid space selection")
    spaces = {item["id"] for item in list_spaces(identity, connection_id)}
    if not set(space_ids).issubset(spaces):
        raise HTTPException(400, "Selected space unavailable")
    run_id = uuid4()
    with connect() as conn, conn.cursor() as cur:
        tenant_context(cur, identity)
        cur.execute(
            "SELECT id FROM connections WHERE id = %s AND user_id = %s FOR UPDATE",
            (connection_id, identity.user_id),
        )
        if not cur.fetchone():
            raise HTTPException(404, "Confluence connection not found")
        cur.execute(
            """SELECT 1 FROM import_runs WHERE connection_id = %s
               AND status IN ('pending', 'running', 'rate_limited') FOR UPDATE""",
            (connection_id,),
        )
        if cur.fetchone():
            raise HTTPException(409, "An import is already active")
        cur.execute(
            """INSERT INTO import_runs (id, tenant_id, connection_id, space_ids)
               VALUES (%s, %s, %s, %s)""",
            (run_id, identity.workspace_id, connection_id, json.dumps(space_ids)),
        )
        cur.execute(
            """INSERT INTO jobs (id, tenant_id, kind, job_key)
               VALUES (%s, %s, 'confluence_import', %s)""",
            (run_id, identity.workspace_id, f"confluence-import:{run_id}"),
        )
    operations.event("import_queued", job_id=str(run_id))
    return status(identity, run_id)


def status(identity: Identity, run_id: UUID) -> dict:
    with connect() as conn, conn.cursor() as cur:
        tenant_context(cur, identity)
        cur.execute(
            """SELECT id, connection_id, space_ids, status, pages_imported, pages_failed,
                      retry_count, last_error, updated_at FROM import_runs WHERE id = %s""",
            (run_id,),
        )
        row = cur.fetchone()
    if not row:
        raise HTTPException(404, "Import not found")
    keys = (
        "id",
        "connection_id",
        "space_ids",
        "status",
        "pages_imported",
        "pages_failed",
        "retry_count",
        "last_error",
        "updated_at",
    )
    result = dict(zip(keys, row, strict=True))
    result["id"] = str(result["id"])
    result["connection_id"] = str(result["connection_id"])
    return result


def list_runs(identity: Identity) -> list[dict]:
    with connect() as conn, conn.cursor() as cur:
        tenant_context(cur, identity)
        cur.execute("SELECT id FROM import_runs ORDER BY created_at DESC LIMIT 20")
        ids = [row[0] for row in cur.fetchall()]
    return [status(identity, run_id) for run_id in ids]


def cancel(identity: Identity, run_id: UUID) -> dict:
    if identity.role != "owner":
        raise HTTPException(403, "Owner required")
    with connect() as conn, conn.cursor() as cur:
        tenant_context(cur, identity)
        cur.execute(
            """UPDATE import_runs SET status = 'cancelled', updated_at = now()
            WHERE id = %s AND status IN ('pending', 'running', 'rate_limited') RETURNING id""",
            (run_id,),
        )
        if not cur.fetchone():
            raise HTTPException(409, "Import is not active")
        cur.execute("UPDATE jobs SET status = 'done', lease_until = NULL WHERE id = %s", (run_id,))
    return status(identity, run_id)


def retry(identity: Identity, run_id: UUID) -> dict:
    if identity.role != "owner":
        raise HTTPException(403, "Owner required")
    with connect() as conn, conn.cursor() as cur:
        tenant_context(cur, identity)
        cur.execute(
            """UPDATE import_runs SET status = 'pending', space_index = 0,
            cursor = NULL, retry_count = 0, last_error = NULL, updated_at = now()
            WHERE id = %s AND status IN ('failed', 'partial', 'cancelled') RETURNING id""",
            (run_id,),
        )
        if not cur.fetchone():
            raise HTTPException(409, "Import cannot be retried")
        cur.execute(
            """UPDATE jobs SET status = 'pending', available_at = now(),
            lease_until = NULL, updated_at = now() WHERE id = %s""",
            (run_id,),
        )
    return status(identity, run_id)


def process_next(run_id: UUID | None = None) -> bool:
    claimed = jobs.claim(run_id)
    if not claimed:
        return False
    job_id, attempt, kind = claimed
    if kind == "probe":
        jobs.finish(job_id, attempt)
    else:
        process_claimed(job_id, attempt)
    return True


def schedule_due() -> UUID | None:
    """Queue one due scan, atomically across worker processes."""
    with connect(admin=True) as conn, conn.cursor() as cur:
        cur.execute(
            """SELECT s.tenant_id, s.connection_id, s.space_ids
            FROM sync_schedules s JOIN connections c ON c.id = s.connection_id
            WHERE s.next_run_at <= now() AND c.grant_status = 'active'
            AND NOT EXISTS (SELECT 1 FROM import_runs r WHERE r.connection_id = s.connection_id
                AND r.status IN ('pending', 'running', 'rate_limited'))
            ORDER BY s.next_run_at FOR UPDATE OF c SKIP LOCKED LIMIT 1"""
        )
        due = cur.fetchone()
        if not due:
            return None
        tenant_id, connection_id, spaces = due
        run_id = uuid4()
        cur.execute(
            """INSERT INTO import_runs (id, tenant_id, connection_id, space_ids)
            VALUES (%s, %s, %s, %s)""",
            (run_id, tenant_id, connection_id, json.dumps(spaces)),
        )
        cur.execute(
            """INSERT INTO jobs (id, tenant_id, kind, job_key)
            VALUES (%s, %s, 'confluence_import', %s)""",
            (run_id, tenant_id, f"confluence-import:{run_id}"),
        )
        cur.execute(
            """UPDATE sync_schedules SET next_run_at = now() + interval '30 minutes'
            WHERE connection_id = %s""",
            (connection_id,),
        )
        return run_id


def process_claimed(run_id: UUID, attempt: int) -> None:
    with connect(admin=True) as conn, conn.cursor() as cur:
        cur.execute(
            """SELECT r.tenant_id, r.connection_id, r.space_ids, r.space_index,
            r.cursor, r.status, c.cloud_id, c.user_id, c.access_cipher, c.access_expires_at,
            c.grant_status FROM import_runs r JOIN connections c ON c.id = r.connection_id
            JOIN jobs j ON j.id = r.id WHERE r.id = %s AND j.attempts = %s
            AND j.status = 'running'""",
            (run_id, attempt),
        )
        row = cur.fetchone()
    if not row:
        return
    (
        tenant_id,
        connection_id,
        spaces,
        index,
        cursor,
        run_status,
        cloud_id,
        user_id,
        encrypted,
        expires,
        grant_status,
    ) = row
    if run_status == "cancelled":
        jobs.finish(run_id, attempt)
        return
    if grant_status != "active":
        _fail(run_id, attempt, "Confluence grant unavailable")
        return
    with connect(admin=True) as conn, conn.cursor() as cur:
        cur.execute(
            """UPDATE import_runs SET status = 'running', updated_at = now()
            WHERE id = %s AND status IN ('pending', 'rate_limited')
            AND EXISTS (SELECT 1 FROM jobs WHERE id = %s AND attempts = %s
                        AND status = 'running')""",
            (run_id, run_id, attempt),
        )
    try:
        if expires <= datetime.now(UTC):
            with connect(admin=True) as conn, conn.cursor() as cur:
                cur.execute(
                    """SELECT u.email, w.name FROM users u, workspaces w
                    WHERE u.id = %s AND w.id = %s""",
                    (user_id, tenant_id),
                )
                row = cur.fetchone()
                if row is None:
                    raise RuntimeError("Import owner was not found")
                email, name = row
            connections.refresh(Identity(user_id, tenant_id, "owner", email, name), connection_id)
            with connect(admin=True) as conn, conn.cursor() as cur:
                cur.execute("SELECT access_cipher FROM connections WHERE id = %s", (connection_id,))
                row = cur.fetchone()
                if row is None:
                    raise RuntimeError("Connection token was not found")
                encrypted = row[0]
        token = connections.cipher().decrypt(encrypted).decode()
        response = _get(cloud_id, token, f"/spaces/{spaces[index]}/pages", cursor)
        if response.status_code in (401, 403):
            connections.quarantine(connection_id)
            _fail(run_id, attempt, "Confluence grant unavailable")
            return
        if response.status_code == 429:
            try:
                delay = min(max(int(response.headers.get("Retry-After", "2")), 1), 3600)
            except ValueError:
                delay = 2
            operations.event("atlassian_rate_limit", retry_after_seconds=delay)
            with connect(admin=True) as conn, conn.cursor() as cur:
                cur.execute(
                    """UPDATE import_runs SET status = 'rate_limited',
                    retry_count = retry_count + 1,
                    updated_at = now() WHERE id = %s AND status != 'cancelled'
                    AND EXISTS (SELECT 1 FROM jobs WHERE id = %s AND attempts = %s
                    AND status = 'running')""",
                    (run_id, run_id, attempt),
                )
                cur.execute(
                    """UPDATE jobs SET status = 'pending', lease_until = NULL,
                    available_at = now() + (%s || ' seconds')::interval WHERE id = %s
                    AND attempts = %s AND status = 'running'""",
                    (delay, run_id, attempt),
                )
            return
        response.raise_for_status()
        payload = response.json()
        pages = payload["results"]
        next_cursor = _next_cursor(payload, response)
        if next_cursor and next_cursor == cursor:
            raise ValueError("Repeated Confluence cursor")
        if not isinstance(pages, list):
            raise ValueError("Invalid page list")
    except (httpx.HTTPError, ValueError, KeyError, IndexError, TypeError, HTTPException):
        _fail(run_id, attempt, "Confluence page request failed")
        return
    with connect(admin=True) as conn, conn.cursor() as cur:
        cur.execute(
            "SELECT grant_status FROM connections WHERE id = %s FOR UPDATE", (connection_id,)
        )
        grant = cur.fetchone()
        if not grant or grant[0] != "active":
            cur.execute(
                """UPDATE import_runs SET status = 'failed',
                last_error = 'Confluence grant unavailable', updated_at = now()
                WHERE id = %s""",
                (run_id,),
            )
            cur.execute(
                "UPDATE jobs SET status = 'done', lease_until = NULL WHERE id = %s", (run_id,)
            )
            return
        cur.execute("SELECT status FROM import_runs WHERE id = %s FOR UPDATE", (run_id,))
        row = cur.fetchone()
        if not row:
            return
        if row[0] == "cancelled":
            cur.execute(
                "UPDATE jobs SET status = 'done', lease_until = NULL WHERE id = %s", (run_id,)
            )
            return
        cur.execute(
            "SELECT 1 FROM jobs WHERE id = %s AND attempts = %s AND status = 'running'",
            (run_id, attempt),
        )
        if not cur.fetchone():
            return
        for position, page in enumerate(pages):
            page_id = str(page.get("id", "")) if isinstance(page, dict) else ""
            if not page_id:
                page_id = f"unidentified:{spaces[index]}:{cursor or 'start'}:{position}"
            try:
                title = page["title"]
                version = int(page["version"]["number"])
                modified = page["version"].get("createdAt")
                if modified is not None and not isinstance(modified, str):
                    raise ValueError("Invalid page timestamp")
                source_modified_at = (
                    datetime.fromisoformat(modified.replace("Z", "+00:00")) if modified else None
                )
                if source_modified_at and source_modified_at.tzinfo is None:
                    raise ValueError("Page timestamp has no timezone")
                body = page["body"]["storage"]["value"]
                if not isinstance(title, str) or not isinstance(body, str):
                    raise ValueError("Invalid page")
                with operations.span("page_parse", body_chars=len(body)):
                    prepared = indexing.prepare_page(body)
                cur.execute(
                    """INSERT INTO imported_pages
                    (tenant_id, connection_id, page_id, space_id, version, title,
                     body_cipher, source_modified_at)
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                    ON CONFLICT (tenant_id, connection_id, page_id) DO UPDATE SET
                    space_id = EXCLUDED.space_id, version = EXCLUDED.version,
                    title = EXCLUDED.title,
                    body_cipher = EXCLUDED.body_cipher,
                    source_modified_at = EXCLUDED.source_modified_at, updated_at = now()
                    WHERE imported_pages.version <= EXCLUDED.version""",
                    (
                        tenant_id,
                        connection_id,
                        page_id,
                        spaces[index],
                        version,
                        title,
                        connections.cipher().encrypt(body.encode()),
                        source_modified_at,
                    ),
                )
                cur.execute(
                    """SELECT version FROM imported_pages WHERE tenant_id = %s
                       AND connection_id = %s AND page_id = %s""",
                    (tenant_id, connection_id, page_id),
                )
                row = cur.fetchone()
                if row is not None and row[0] == version:
                    with operations.span("page_index", chunk_count=len(prepared.chunks)):
                        indexing.index_page(
                            cur, tenant_id, connection_id, page_id, version, title, prepared
                        )
                cur.execute(
                    """DELETE FROM removed_pages WHERE tenant_id = %s
                    AND connection_id = %s AND page_id = %s""",
                    (tenant_id, connection_id, page_id),
                )
                outcome, error = "imported", None
            except (KeyError, ValueError, TypeError):
                outcome, error = "failed", "Unsupported or malformed page"
            operations.event("page_import_result", outcome=outcome)
            cur.execute(
                """INSERT INTO import_page_outcomes (run_id, tenant_id, page_id, status, error)
                VALUES (%s, %s, %s, %s, %s) ON CONFLICT (run_id, page_id)
                DO UPDATE SET status = EXCLUDED.status, error = EXCLUDED.error""",
                (run_id, tenant_id, page_id, outcome, error),
            )
        cur.execute(
            """SELECT count(*) FILTER (WHERE status = 'imported'),
            count(*) FILTER (WHERE status = 'failed')
            FROM import_page_outcomes WHERE run_id = %s""",
            (run_id,),
        )
        row = cur.fetchone()
        if row is None:
            raise RuntimeError("Import outcome counts were not returned")
        imported, failed = row
        next_index = index if next_cursor else index + 1
        complete = next_index >= len(spaces)
        state = ("partial" if failed else "completed") if complete else "pending"
        if complete and not failed:
            cur.execute(
                """INSERT INTO removed_pages (tenant_id, connection_id, page_id)
                SELECT tenant_id, connection_id, page_id FROM imported_pages p
                WHERE p.tenant_id = %s AND p.connection_id = %s
                  AND p.space_id = ANY(%s)
                  AND NOT EXISTS (SELECT 1 FROM import_page_outcomes o
                                  WHERE o.run_id = %s AND o.page_id = p.page_id)
                ON CONFLICT (tenant_id, connection_id, page_id)
                DO UPDATE SET removed_at = now()""",
                (tenant_id, connection_id, spaces, run_id),
            )
            cur.execute(
                """DELETE FROM imported_pages p WHERE p.tenant_id = %s
                AND p.connection_id = %s AND p.space_id = ANY(%s)
                AND NOT EXISTS (SELECT 1 FROM import_page_outcomes o
                                WHERE o.run_id = %s AND o.page_id = p.page_id)""",
                (tenant_id, connection_id, spaces, run_id),
            )
            if cur.rowcount:
                # A deleted page may still appear inside an old model context.
                cur.execute("DELETE FROM evaluation_captures WHERE tenant_id = %s", (tenant_id,))
            cur.execute(
                """INSERT INTO sync_schedules (tenant_id, connection_id, space_ids, next_run_at)
                VALUES (%s, %s, %s, now() + interval '30 minutes')
                ON CONFLICT (connection_id) DO UPDATE SET
                space_ids = EXCLUDED.space_ids, next_run_at = EXCLUDED.next_run_at""",
                (tenant_id, connection_id, json.dumps(spaces)),
            )
        cur.execute(
            """UPDATE import_runs SET space_index = %s, cursor = %s, status = %s,
            pages_imported = %s, pages_failed = %s, last_error = NULL,
            updated_at = now() WHERE id = %s""",
            (next_index, next_cursor, state, imported, failed, run_id),
        )
        cur.execute(
            """UPDATE jobs SET status = %s, lease_until = NULL,
            available_at = now(), updated_at = now() WHERE id = %s AND attempts = %s""",
            ("done" if complete else "pending", run_id, attempt),
        )


def _fail(run_id: UUID, attempt: int, message: str) -> None:
    with connect(admin=True) as conn, conn.cursor() as cur:
        cur.execute(
            "SELECT 1 FROM jobs WHERE id = %s AND attempts = %s AND status = 'running'",
            (run_id, attempt),
        )
        if not cur.fetchone():
            return
        cur.execute(
            "SELECT retry_count, status FROM import_runs WHERE id = %s FOR UPDATE", (run_id,)
        )
        row = cur.fetchone()
        if not row or row[1] == "cancelled":
            return
        count = row[0] + 1
        terminal = message == "Confluence grant unavailable" or count >= 5
        cur.execute(
            """UPDATE import_runs SET retry_count = %s, status = %s,
            last_error = %s, updated_at = now() WHERE id = %s
            AND EXISTS (SELECT 1 FROM jobs WHERE id = %s AND attempts = %s
                        AND status = 'running')""",
            (count, "failed" if terminal else "pending", message, run_id, run_id, attempt),
        )
        cur.execute(
            """UPDATE jobs SET status = %s, lease_until = NULL,
            available_at = now() + (%s || ' seconds')::interval WHERE id = %s
            AND attempts = %s AND status = 'running'""",
            ("failed" if terminal else "pending", min(2**count, 60), run_id, attempt),
        )
