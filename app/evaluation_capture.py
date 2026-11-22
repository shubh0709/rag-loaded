"""Opt-in, same-answer evaluation evidence stored inside the tenant database."""

from __future__ import annotations

import argparse
import json
import os
from contextlib import contextmanager
from contextvars import ContextVar
from datetime import UTC, datetime, timedelta
from hashlib import sha256
from pathlib import Path
from time import perf_counter
from uuid import UUID, uuid4

from app import indexing, operations
from app.config import get_settings
from app.database import connect
from app.identity import Identity, tenant_context

current: ContextVar[dict | None] = ContextVar("evaluation_capture", default=None)


def source(item: dict) -> dict:
    """Keep the precise chunk identity, offsets, and text seen by this answer."""
    return {
        "cloud_id": item["cloud_id"],
        "page_id": item["page_id"],
        "version": item["version"],
        "chunk_id": str(item.get("chunk_id") or f"{item['page_id']}:{item.get('source_start', 0)}"),
        "start": item.get("source_start", 0),
        "end": item.get("source_end", len(item["content"])),
        "quote": item["content"],
        "title": item.get("title"),
        "heading_path": item.get("heading_path", []),
    }


def start(identity: Identity, question: str, conversation_id: UUID, prior: list[str]) -> dict:
    return {
        "contract_version": 1,
        "record_type": "rag_loaded_live_capture",
        "origin": "approved_traffic",
        "capture_id": str(uuid4()),
        "trace_id": operations.trace_id.get() or operations.new_trace_id(),
        "captured_at": datetime.now(UTC).isoformat(),
        "viewer_id": str(identity.user_id),
        "tenant_id": str(identity.workspace_id),
        "conversation_id": str(conversation_id),
        "question": question,
        "conversation_prefix": prior,
        "ranked": [],
        "reranker_input": [],
        "selected": [],
        "authorized_sources": [],
        "model_context": None,
        "stage_ms": {},
        "stage_status": {
            stage: "not_applicable"
            for stage in (
                "viewer_grant",
                "retrieval",
                "context_build",
                "generation",
                "final_permission_check",
            )
        },
        "pipeline_id": f"rag-loaded-{get_settings().app_env}-v1",
        "chunker_version": indexing.CHUNKER_VERSION,
        "embedding_model": indexing.EMBEDDING_MODEL,
        "status": "pending",
    }


@contextmanager
def timed(stage: str):
    capture = current.get()
    started = perf_counter()
    try:
        yield
    finally:
        if capture is not None:
            capture["stage_ms"][stage] = (perf_counter() - started) * 1000
            capture["stage_status"][stage] = "available"


def finish(identity: Identity, capture: dict, result: dict) -> None:
    """Save after chat storage commits; capture failure must not break an answer."""
    from app.chat import POLICY

    settings = get_settings()
    capture["stage_ms"]["total"] = (perf_counter() - capture.pop("_started_monotonic")) * 1000
    capture["status"] = result["status"]
    capture["answer"] = result["answer"]
    selected = {item["id"]: item for item in capture["selected"]}
    capture["citations"] = [
        {"id": item["id"], "source": selected.get(item["id"])} for item in result["citations"]
    ]
    capture["prompt_sha256"] = sha256(POLICY.encode()).hexdigest()
    capture["model_id"] = (
        settings.openai_model or settings.model_name
        if getattr(settings, "openai_api_key", None)
        else settings.model_name
    )
    capture["model_mode"] = "real"
    capture["target_environment"] = settings.app_env
    capture["authorization_snapshot_sha256"] = sha256(
        json.dumps(capture["authorized_sources"], sort_keys=True).encode()
    ).hexdigest()
    capture["evidence_snapshot_sha256"] = sha256(
        json.dumps(capture["selected"], sort_keys=True).encode()
    ).hexdigest()
    capture["trace_availability"] = {
        "ranked": "available"
        if capture["stage_status"]["retrieval"] == "available"
        else "not_applicable",
        "selected": "available"
        if capture["stage_status"]["context_build"] == "available"
        else "not_applicable",
        "authorization": "available"
        if capture["stage_status"]["retrieval"] == "available"
        else "not_applicable",
        "model_context": "available" if capture["model_context"] is not None else "not_applicable",
    }
    try:
        with connect() as conn, conn.cursor() as cur:
            tenant_context(cur, identity)
            # Lock every selected source until the capture commits. A concurrent
            # disconnect or page deletion then removes the committed capture.
            for selected_source in capture["selected"]:
                cur.execute(
                    """SELECT 1 FROM document_versions v
                       JOIN connections s ON s.id = v.connection_id
                       WHERE v.tenant_id = %s AND v.active AND s.grant_status = 'active'
                         AND s.cloud_id = %s AND v.page_id = %s AND v.version = %s
                       FOR SHARE OF v, s""",
                    (
                        identity.workspace_id,
                        selected_source["cloud_id"],
                        selected_source["page_id"],
                        selected_source["version"],
                    ),
                )
                if cur.fetchone() is None:
                    operations.logger.warning(
                        "evaluation_capture_skipped_stale_source trace_id=%s",
                        capture.get("trace_id"),
                    )
                    return
            cur.execute(
                """INSERT INTO evaluation_captures
                   (id, tenant_id, viewer_id, conversation_id, trace_id, payload, expires_at)
                   VALUES (%s, %s, %s, %s, %s, %s::jsonb, %s)""",
                (
                    UUID(capture["capture_id"]),
                    identity.workspace_id,
                    identity.user_id,
                    UUID(capture["conversation_id"]),
                    capture["trace_id"],
                    json.dumps(capture),
                    datetime.now(UTC) + timedelta(days=settings.eval_capture_retention_days),
                ),
            )
    except Exception as exc:  # noqa: BLE001 - an evaluation write cannot affect the answer
        operations.logger.error(
            "evaluation_capture_failed trace_id=%s error_type=%s",
            capture.get("trace_id"),
            type(exc).__name__,
        )


def export(tenant_id: UUID, destination: Path, since: datetime, limit: int) -> int:
    """Operator export; never expose a cross-tenant database credential to the evaluator."""
    if destination.exists():
        raise FileExistsError(destination)
    with connect(admin=True) as conn, conn.cursor() as cur:
        cur.execute(
            """SELECT payload FROM evaluation_captures
               WHERE tenant_id = %s AND created_at >= %s AND expires_at > now()
               ORDER BY created_at, id LIMIT %s""",
            (tenant_id, since, limit + 1),
        )
        rows = cur.fetchall()
    if len(rows) > limit:
        raise OverflowError("Export exceeds --limit; split the time window before retrying")
    descriptor = os.open(destination, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    try:
        with os.fdopen(descriptor, "w", encoding="utf-8") as output:
            for (payload,) in rows:
                output.write(json.dumps(payload, ensure_ascii=False, default=str) + "\n")
    except BaseException:
        destination.unlink(missing_ok=True)
        raise
    return len(rows)


def purge_expired() -> int:
    with connect(admin=True) as conn, conn.cursor() as cur:
        cur.execute("DELETE FROM evaluation_captures WHERE expires_at <= now()")
        return cur.rowcount


def purge_tenant(tenant_id: UUID) -> int:
    with connect(admin=True) as conn, conn.cursor() as cur:
        cur.execute("DELETE FROM evaluation_captures WHERE tenant_id = %s", (tenant_id,))
        return cur.rowcount


def main() -> None:
    parser = argparse.ArgumentParser(description="Export or purge RAG evaluation captures")
    sub = parser.add_subparsers(dest="command", required=True)
    dump = sub.add_parser("export")
    dump.add_argument("--tenant-id", type=UUID, required=True)
    dump.add_argument("--since", type=datetime.fromisoformat, required=True)
    dump.add_argument("--output", type=Path, required=True)
    dump.add_argument("--limit", type=int, default=1000)
    sub.add_parser("purge-expired")
    remove = sub.add_parser("purge-tenant")
    remove.add_argument("--tenant-id", type=UUID, required=True)
    args = parser.parse_args()
    if args.command == "purge-expired":
        print(purge_expired())
    elif args.command == "purge-tenant":
        print(purge_tenant(args.tenant_id))
    else:
        if args.since.tzinfo is None or args.limit < 1 or args.limit > 10000:
            parser.error("--since needs a timezone and --limit must be 1..10000")
        print(export(args.tenant_id, args.output, args.since, args.limit))


if __name__ == "__main__":
    main()
