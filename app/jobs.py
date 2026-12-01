"""Small durable Postgres queue and its operator CLI."""

import argparse
import time
from pathlib import Path
from typing import LiteralString, cast
from uuid import UUID, uuid4

from psycopg import sql
from psycopg.conninfo import conninfo_to_dict

from app import operations
from app.config import get_settings
from app.database import SCHEMA_VERSION, connect

MIGRATIONS = Path(__file__).resolve().parent.parent / "migrations"


def migrate() -> None:
    with connect(admin=True) as conn, conn.cursor() as cur:
        cur.execute("CREATE TABLE IF NOT EXISTS schema_migrations (version integer PRIMARY KEY)")
        cur.execute("SELECT version FROM schema_migrations ORDER BY version DESC LIMIT 1")
        row = cur.fetchone()
        if row and row[0] > SCHEMA_VERSION:
            raise RuntimeError("database schema is newer than this application")
        for version in range((row[0] if row else 0) + 1, SCHEMA_VERSION + 1):
            if version == 2:
                cur.execute("SELECT 1 FROM pg_roles WHERE rolname = 'rag_app'")
                if not cur.fetchone():
                    cur.execute("CREATE ROLE rag_app NOLOGIN")
            name = {
                1: "jobs",
                2: "identity",
                3: "connections",
                4: "imports",
                5: "indexing",
                6: "sync",
                7: "chat",
                8: "source_modified",
                9: "evaluation_capture",
            }[version]
            migration = MIGRATIONS / f"{version:04d}_{name}.sql"
            for statement in migration.read_text().split(";"):
                if statement.strip():
                    # Statements come only from bundled migration files.
                    cur.execute(sql.SQL(cast(LiteralString, statement)))
            cur.execute("INSERT INTO schema_migrations (version) VALUES (%s)", (version,))
        app_url = get_settings().app_database_url
        if app_url:
            password = conninfo_to_dict(app_url).get("password")
            if not password:
                raise RuntimeError("APP_DATABASE_URL requires a password")
            cur.execute(
                sql.SQL("ALTER ROLE rag_app LOGIN PASSWORD {}").format(sql.Literal(password))
            )
        cur.execute("GRANT SELECT ON schema_migrations TO rag_app")


def enqueue_probe(tenant_id: UUID, job_key: str) -> UUID:
    job_id = uuid4()
    with connect(admin=True) as conn, conn.cursor() as cur:
        cur.execute(
            """INSERT INTO jobs (id, tenant_id, kind, job_key)
               VALUES (%s, %s, 'probe', %s)
               ON CONFLICT (tenant_id, job_key) DO UPDATE SET job_key = EXCLUDED.job_key
               RETURNING id""",
            (job_id, tenant_id, job_key),
        )
        row = cur.fetchone()
        if row is None:
            raise RuntimeError("Job enqueue did not return an ID")
        return row[0]


def claim(job_id: UUID | None = None) -> tuple[UUID, int, str] | None:
    with connect(admin=True) as conn, conn.cursor() as cur:
        cur.execute(
            """WITH candidate AS (
                   SELECT id FROM jobs
                   WHERE kind IN ('probe', 'confluence_import')
                     AND (%s::uuid IS NULL OR id = %s)
                     AND ((status = 'pending' AND available_at <= now())
                      OR (status = 'running' AND lease_until < now())
                   )
                   ORDER BY created_at
                   FOR UPDATE SKIP LOCKED LIMIT 1
               )
               UPDATE jobs SET status = 'running', attempts = attempts + 1,
                   lease_until = now() + interval '60 seconds', updated_at = now()
               FROM candidate WHERE jobs.id = candidate.id
               RETURNING jobs.id, jobs.attempts, jobs.kind""",
            (job_id, job_id),
        )
        row = cur.fetchone()
        return (row[0], row[1], row[2]) if row else None


def finish(job_id: UUID, attempt: int) -> None:
    with connect(admin=True) as conn, conn.cursor() as cur:
        cur.execute(
            """UPDATE jobs SET status = 'done', lease_until = NULL, updated_at = now()
               WHERE id = %s AND attempts = %s AND status = 'running'""",
            (job_id, attempt),
        )


def worker() -> None:
    last_capture_purge = 0.0
    while True:
        if time.monotonic() - last_capture_purge >= 86400:
            from app.evaluation_capture import purge_expired

            try:
                purge_expired()
            except Exception as exc:  # noqa: BLE001 - keep the job worker available
                operations.logger.error(
                    "evaluation_capture_purge_failed error_type=%s", type(exc).__name__
                )
            last_capture_purge = time.monotonic()
        claimed = claim()
        if claimed is None:
            from app.imports import schedule_due

            if schedule_due():
                continue
            time.sleep(1)
            continue
        job_id, attempt, kind = claimed
        token = operations.trace_id.set(operations.new_trace_id())
        try:
            with operations.span(
                "job_process",
                run_id=operations.trace_id.get(),
                job_id=str(job_id),
                kind=kind,
                attempt=attempt,
            ):
                operations.event("job_claimed", job_id=str(job_id), kind=kind, attempt=attempt)
                if kind == "probe":
                    finish(job_id, attempt)
                else:
                    from app.imports import process_claimed

                    process_claimed(job_id, attempt)
        finally:
            operations.trace_id.reset(token)


def main() -> None:
    parser = argparse.ArgumentParser()
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("migrate")
    sub.add_parser("worker")
    enqueue = sub.add_parser("enqueue-probe")
    enqueue.add_argument("tenant_id", type=UUID)
    enqueue.add_argument("job_key")
    status = sub.add_parser("status")
    status.add_argument("job_id", type=UUID)
    args = parser.parse_args()
    if args.command == "migrate":
        migrate()
    elif args.command == "worker":
        worker()
    elif args.command == "enqueue-probe":
        print(enqueue_probe(args.tenant_id, args.job_key))
    elif args.command == "status":
        with connect(admin=True) as conn, conn.cursor() as cur:
            cur.execute("SELECT status FROM jobs WHERE id = %s", (args.job_id,))
            row = cur.fetchone()
            print(row[0] if row else "missing")


if __name__ == "__main__":
    main()
