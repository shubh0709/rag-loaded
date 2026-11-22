"""Postgres connection and schema compatibility checks."""

from psycopg.conninfo import conninfo_to_dict

from app.config import get_settings

SCHEMA_VERSION = 9


def connect(*, admin: bool = False):
    import psycopg

    settings = get_settings()
    url = settings.database_url if admin else settings.app_database_url or settings.database_url
    if not url:
        raise RuntimeError("DATABASE_URL is required")
    if not admin and settings.app_database_url:
        if conninfo_to_dict(settings.app_database_url).get("user") != "rag_app":
            raise RuntimeError("APP_DATABASE_URL must authenticate as rag_app")
    conn = psycopg.connect(url, connect_timeout=2)
    if not admin and not settings.app_database_url:
        with conn.cursor() as cur:
            cur.execute("SET ROLE rag_app")
    return conn


def schema_ready() -> bool:
    try:
        with connect() as conn, conn.cursor() as cur:
            cur.execute(
                """SELECT version, to_regclass('public.jobs') IS NOT NULL
                   FROM schema_migrations ORDER BY version DESC LIMIT 1"""
            )
            row = cur.fetchone()
            return row is not None and row[0] == SCHEMA_VERSION and row[1]
    except Exception:
        return False
