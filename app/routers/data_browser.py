"""Read-only, development-only access to the local Postgres tables."""

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import JSONResponse
from psycopg import sql

from app.config import get_settings
from app.database import connect
from app.identity import CurrentIdentity


def development_only() -> None:
    if get_settings().app_env != "development":
        raise HTTPException(status_code=404, detail="Not found")


router = APIRouter(
    prefix="/api/dev/data", tags=["development data"], dependencies=[Depends(development_only)]
)


def _response(payload: dict) -> JSONResponse:
    return JSONResponse(payload, headers={"Cache-Control": "no-store"})


@router.get("/tables")
def list_tables(_identity: CurrentIdentity) -> JSONResponse:
    with connect(admin=True) as conn, conn.cursor() as cur:
        cur.execute(
            "SELECT tablename FROM pg_catalog.pg_tables "
            "WHERE schemaname = 'public' ORDER BY tablename"
        )
        tables = [row[0] for row in cur.fetchall()]
    return _response({"tables": tables})


@router.get("/tables/{table}")
def read_table(
    table: str,
    _identity: CurrentIdentity,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
    search: str = Query(default="", max_length=200),
) -> JSONResponse:
    search = search.strip()
    row_filter = sql.SQL(
        " WHERE EXISTS (SELECT 1 FROM jsonb_each_text(to_jsonb(t)) AS field "
        "WHERE strpos(lower(field.value), lower(%s)) > 0)"
    ) if search else sql.SQL("")
    filter_params = (search,) if search else ()
    with connect(admin=True) as conn, conn.cursor() as cur:
        cur.execute(
            "SELECT tablename FROM pg_catalog.pg_tables "
            "WHERE schemaname = 'public' AND tablename = %s",
            (table,),
        )
        if cur.fetchone() is None:
            raise HTTPException(status_code=404, detail="Table not found")
        cur.execute(
            "SELECT column_name FROM information_schema.columns "
            "WHERE table_schema = 'public' AND table_name = %s ORDER BY ordinal_position",
            (table,),
        )
        columns = [row[0] for row in cur.fetchall()]
        cur.execute(
            sql.SQL("SELECT count(*) FROM public.{} t{}").format(
                sql.Identifier(table), row_filter
            ),
            filter_params,
        )
        total = cur.fetchone()[0]
        cur.execute(
            sql.SQL(
                "SELECT row_to_json(t) FROM "
                "(SELECT * FROM public.{} t{} ORDER BY ctid LIMIT %s OFFSET %s) t"
            ).format(sql.Identifier(table), row_filter),
            (*filter_params, page_size, (page - 1) * page_size),
        )
        rows = [row[0] for row in cur.fetchall()]
    return _response(
        {"table": table, "columns": columns, "rows": rows, "total": total,
         "search": search,
         "page": page, "page_size": page_size}
    )
