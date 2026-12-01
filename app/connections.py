"""Atlassian 3LO grants, site selection, and encrypted token rotation."""

import base64
import hashlib
import json
import logging
import secrets
from datetime import UTC, datetime, timedelta
from urllib.parse import urlencode, urlparse
from uuid import UUID, uuid4

import httpx
from cryptography.fernet import Fernet
from fastapi import HTTPException

from app import operations
from app.config import get_settings
from app.database import connect
from app.identity import Identity, tenant_context, token_hash

AUTH_URL = "https://auth.atlassian.com/authorize"
TOKEN_URL = "https://auth.atlassian.com/oauth/token"
RESOURCES_URL = "https://api.atlassian.com/oauth/token/accessible-resources"
SCOPES = {
    "confluence": {"read:space:confluence", "read:page:confluence"},
    "jira": {"read:jira-user"},
}


class ConnectionAccessLogFilter(logging.Filter):
    """Keep OAuth codes, state, and selection handles out of Uvicorn access logs."""

    def filter(self, record: logging.LogRecord) -> bool:
        if isinstance(record.args, tuple) and len(record.args) == 5:
            path = record.args[2]
            if isinstance(path, str):
                path = path.split("?", 1)[0]
                if path.startswith("/api/connections/pending/"):
                    path = "/api/connections/pending/[redacted]"
                record.args = (*record.args[:2], path, *record.args[3:])
        return True


logging.getLogger("uvicorn.access").addFilter(ConnectionAccessLogFilter())


def http_client() -> httpx.Client:
    return httpx.Client(timeout=10)


def oauth_settings():
    settings = get_settings()
    if not (
        settings.atlassian_client_id
        and settings.atlassian_client_secret
        and settings.atlassian_redirect_uri
        and settings.app_secret_key
    ):
        raise HTTPException(503, "Atlassian connection is not configured")
    if len(settings.app_secret_key) < 32:
        raise HTTPException(503, "Atlassian token key is too short")
    if settings.app_env != "development" and not settings.atlassian_redirect_uri.startswith(
        "https://"
    ):
        raise HTTPException(503, "Atlassian callback must use HTTPS")
    return settings


def cipher() -> Fernet:
    configured_secret = oauth_settings().app_secret_key
    if configured_secret is None:
        raise HTTPException(503, "Atlassian token key is not configured")
    secret = configured_secret.encode()
    return Fernet(base64.urlsafe_b64encode(hashlib.sha256(secret).digest()))


def _token_pair(payload: dict) -> tuple[bytes, bytes, datetime]:
    if not isinstance(payload, dict) or not all(
        isinstance(payload.get(name), str) and payload[name]
        for name in ("access_token", "refresh_token")
    ):
        raise HTTPException(400, "Atlassian did not provide a renewable grant")
    try:
        lifetime = int(payload["expires_in"])
    except (KeyError, ValueError, TypeError) as exc:
        raise HTTPException(400, "Atlassian grant has no expiry") from exc
    if lifetime <= 0:
        raise HTTPException(400, "Atlassian grant is expired")
    vault = cipher()
    return (
        vault.encrypt(payload["access_token"].encode()),
        vault.encrypt(payload["refresh_token"].encode()),
        datetime.now(UTC) + timedelta(seconds=lifetime),
    )


def _exchange(form: dict) -> dict:
    settings = oauth_settings()
    grant_type = "refresh" if form.get("grant_type") == "refresh_token" else "authorization"
    with operations.span("atlassian_oauth_exchange", grant_type=grant_type):
        with http_client() as client:
            try:
                response = client.post(
                    TOKEN_URL,
                    json={
                        **form,
                        "client_id": settings.atlassian_client_id,
                        "client_secret": settings.atlassian_client_secret,
                    },
                )
                response.raise_for_status()
                return response.json()
            except httpx.HTTPStatusError as exc:
                if exc.response.status_code == 400:
                    raise HTTPException(400, "Atlassian grant rejected") from exc
                raise HTTPException(502, "Atlassian token exchange failed") from exc
            except (httpx.HTTPError, ValueError) as exc:
                raise HTTPException(502, "Atlassian token exchange failed") from exc


def _resources(access_token: str) -> list[dict]:
    with operations.span("atlassian_site_lookup"):
        with http_client() as client:
            try:
                response = client.get(
                    RESOURCES_URL, headers={"Authorization": f"Bearer {access_token}"}
                )
                response.raise_for_status()
                resources = response.json()
                if not isinstance(resources, list):
                    raise ValueError("resources must be a list")
                return resources
            except (httpx.HTTPError, ValueError) as exc:
                raise HTTPException(502, "Atlassian site lookup failed") from exc


def valid_resource(resource: dict, product: str) -> bool:
    if not isinstance(resource, dict):
        return False
    url = resource.get("url", "")
    try:
        parsed = urlparse(url) if isinstance(url, str) else urlparse("")
        hostname = parsed.hostname
    except ValueError:
        return False
    return (
        isinstance(resource.get("id"), str)
        and bool(resource["id"])
        and isinstance(resource.get("name"), str)
        and parsed.scheme == "https"
        and hostname is not None
        and hostname.endswith(".atlassian.net")
        and parsed.path in ("", "/")
        and isinstance(resource.get("scopes"), list)
        and all(isinstance(scope, str) for scope in resource["scopes"])
        and SCOPES[product].issubset(set(resource["scopes"]))
    )


def start(identity: Identity, product: str) -> str:
    settings = oauth_settings()
    if product not in SCOPES:
        raise HTTPException(404, "Unknown product")
    state = secrets.token_urlsafe(32)
    with connect() as conn, conn.cursor() as cur:
        tenant_context(cur, identity)
        cur.execute(
            "DELETE FROM oauth_attempts WHERE user_id = %s AND expires_at <= now()",
            (identity.user_id,),
        )
        cur.execute(
            """INSERT INTO oauth_attempts (state_hash, tenant_id, user_id, product, expires_at)
               VALUES (%s, %s, %s, %s, now() + interval '10 minutes')""",
            (token_hash(state), identity.workspace_id, identity.user_id, product),
        )
    return (
        AUTH_URL
        + "?"
        + urlencode(
            {
                "audience": "api.atlassian.com",
                "client_id": settings.atlassian_client_id,
                "scope": " ".join(sorted(SCOPES[product] | {"offline_access"})),
                "redirect_uri": settings.atlassian_redirect_uri,
                "state": state,
                "response_type": "code",
                "prompt": "consent",
            }
        )
    )


def callback(identity: Identity, state: str, code: str) -> str:
    with connect() as conn, conn.cursor() as cur:
        tenant_context(cur, identity)
        cur.execute(
            """UPDATE oauth_attempts SET consumed_at = now()
               WHERE state_hash = %s AND user_id = %s AND consumed_at IS NULL
                 AND expires_at > now() RETURNING product""",
            (token_hash(state), identity.user_id),
        )
        row = cur.fetchone()
        if not row:
            raise HTTPException(400, "Invalid or expired OAuth state")
        product = row[0]
    settings = oauth_settings()
    payload = _exchange(
        {
            "grant_type": "authorization_code",
            "code": code,
            "redirect_uri": settings.atlassian_redirect_uri,
        }
    )
    access_cipher, refresh_cipher, expires_at = _token_pair(payload)
    resources = [r for r in _resources(payload["access_token"]) if valid_resource(r, product)]
    if not resources:
        raise HTTPException(400, "No site with required scopes")
    selection = secrets.token_urlsafe(32)
    with connect() as conn, conn.cursor() as cur:
        tenant_context(cur, identity)
        cur.execute(
            """UPDATE oauth_attempts SET selection_hash = %s, access_cipher = %s,
                 refresh_cipher = %s, access_expires_at = %s, resources = %s
               WHERE state_hash = %s AND user_id = %s AND consumed_at IS NOT NULL
                 AND expires_at > now()""",
            (
                token_hash(selection),
                access_cipher,
                refresh_cipher,
                expires_at,
                json.dumps(resources),
                token_hash(state),
                identity.user_id,
            ),
        )
    return selection


def pending_sites(identity: Identity, selection: str) -> list[dict]:
    with connect() as conn, conn.cursor() as cur:
        tenant_context(cur, identity)
        cur.execute(
            """SELECT resources FROM oauth_attempts WHERE selection_hash = %s
               AND user_id = %s AND expires_at > now() AND access_expires_at > now()""",
            (token_hash(selection), identity.user_id),
        )
        row = cur.fetchone()
    if not row:
        raise HTTPException(400, "Site selection expired")
    return [{"id": r["id"], "name": r["name"], "url": r["url"]} for r in row[0]]


def select(identity: Identity, selection: str, cloud_id: str) -> dict:
    with connect() as conn, conn.cursor() as cur:
        tenant_context(cur, identity)
        cur.execute(
            """SELECT product, access_cipher, refresh_cipher, access_expires_at
               FROM oauth_attempts WHERE selection_hash = %s AND user_id = %s
                 AND expires_at > now() AND access_expires_at > now() FOR UPDATE""",
            (token_hash(selection), identity.user_id),
        )
        row = cur.fetchone()
        if not row:
            raise HTTPException(400, "Site selection expired")
        product, access_cipher, refresh_cipher, access_expires_at = row
        live_resources = _resources(cipher().decrypt(access_cipher).decode())
        site = next(
            (r for r in live_resources if valid_resource(r, product) and r["id"] == cloud_id),
            None,
        )
        if not site:
            raise HTTPException(400, "Site or scopes not granted")
        connection_id = uuid4()
        cur.execute(
            """INSERT INTO connections (id, tenant_id, user_id, product, cloud_id,
                 site_name, site_url, access_cipher, refresh_cipher, access_expires_at)
               VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
               ON CONFLICT (tenant_id, user_id, product, cloud_id) DO UPDATE SET
                 site_name = EXCLUDED.site_name, site_url = EXCLUDED.site_url,
                 access_cipher = EXCLUDED.access_cipher, refresh_cipher = EXCLUDED.refresh_cipher,
                 access_expires_at = EXCLUDED.access_expires_at, grant_status = 'active'
               RETURNING id""",
            (
                connection_id,
                identity.workspace_id,
                identity.user_id,
                product,
                cloud_id,
                site["name"],
                site["url"],
                access_cipher,
                refresh_cipher,
                access_expires_at,
            ),
        )
        row = cur.fetchone()
        if row is None:
            raise RuntimeError("Connection upsert did not return an ID")
        connection_id = row[0]
        cur.execute(
            "DELETE FROM oauth_attempts WHERE selection_hash = %s", (token_hash(selection),)
        )
    return {
        "id": str(connection_id),
        "product": product,
        "cloud_id": cloud_id,
        "site_name": site["name"],
        "site_url": site["url"],
        "grant_status": "active",
    }


def list_connections(identity: Identity) -> list[dict]:
    with connect() as conn, conn.cursor() as cur:
        tenant_context(cur, identity)
        cur.execute(
            """SELECT id, product, cloud_id, site_name, site_url, grant_status
               FROM connections WHERE user_id = %s ORDER BY product, site_name""",
            (identity.user_id,),
        )
        rows = cur.fetchall()
    return [
        dict(
            zip(
                ("id", "product", "cloud_id", "site_name", "site_url", "grant_status"),
                (str(row[0]), *row[1:]),
                strict=True,
            )
        )
        for row in rows
    ]


def disconnect(identity: Identity, connection_id: UUID) -> bool:
    with connect() as conn, conn.cursor() as cur:
        tenant_context(cur, identity)
        cur.execute(
            """UPDATE import_runs SET status = 'cancelled', updated_at = now()
               WHERE connection_id = %s AND status IN ('pending', 'running', 'rate_limited')
               AND connection_id IN (SELECT id FROM connections WHERE user_id = %s)""",
            (connection_id, identity.user_id),
        )
        cur.execute(
            """UPDATE jobs SET status = 'done', lease_until = NULL
               WHERE id IN (SELECT r.id FROM import_runs r
                            JOIN connections c ON c.id = r.connection_id
                            WHERE c.id = %s AND c.user_id = %s)""",
            (connection_id, identity.user_id),
        )
        cur.execute(
            "DELETE FROM connections WHERE id = %s AND user_id = %s",
            (connection_id, identity.user_id),
        )
        disconnected = cur.rowcount == 1
        if disconnected:
            # A capture may contain page text from this connection.
            cur.execute(
                "DELETE FROM evaluation_captures WHERE tenant_id = %s",
                (identity.workspace_id,),
            )
        return disconnected


def quarantine(connection_id: UUID) -> None:
    """Fail closed for an authorization failure, including indexed evidence."""
    with connect(admin=True) as conn, conn.cursor() as cur:
        cur.execute("SELECT id FROM connections WHERE id = %s FOR UPDATE", (connection_id,))
        if not cur.fetchone():
            return
        cur.execute(
            "UPDATE connections SET grant_status = 'invalid' WHERE id = %s", (connection_id,)
        )
        cur.execute(
            """UPDATE document_chunks SET active = false WHERE document_version_id IN
            (SELECT id FROM document_versions WHERE connection_id = %s)""",
            (connection_id,),
        )
        cur.execute(
            "UPDATE document_versions SET active = false WHERE connection_id = %s", (connection_id,)
        )


def refresh(identity: Identity, connection_id: UUID) -> dict:
    with connect() as conn, conn.cursor() as cur:
        tenant_context(cur, identity)
        cur.execute(
            """SELECT product, cloud_id, refresh_cipher FROM connections
               WHERE id = %s AND user_id = %s FOR UPDATE""",
            (connection_id, identity.user_id),
        )
        row = cur.fetchone()
        if not row:
            raise HTTPException(404, "Connection not found")
        product, cloud_id, refresh_cipher = row
        rotated = None
        try:
            payload = _exchange(
                {
                    "grant_type": "refresh_token",
                    "refresh_token": cipher().decrypt(refresh_cipher).decode(),
                }
            )
            access_cipher, new_refresh_cipher, expires_at = _token_pair(payload)
            rotated = (access_cipher, new_refresh_cipher, expires_at)
            resources = _resources(payload["access_token"])
            site = next(
                (r for r in resources if valid_resource(r, product) and r["id"] == cloud_id),
                None,
            )
            if not site:
                raise HTTPException(400, "Site or scopes no longer granted")
        except HTTPException as exc:
            if exc.status_code >= 500:
                if rotated:
                    cur.execute(
                        """UPDATE connections SET access_cipher = %s, refresh_cipher = %s,
                             access_expires_at = %s WHERE id = %s""",
                        (*rotated, connection_id),
                    )
                    conn.commit()
                raise
            if rotated:
                cur.execute(
                    """UPDATE connections SET access_cipher = %s, refresh_cipher = %s,
                         access_expires_at = %s, grant_status = 'invalid' WHERE id = %s""",
                    (*rotated, connection_id),
                )
            else:
                cur.execute(
                    "UPDATE connections SET grant_status = 'invalid' WHERE id = %s",
                    (connection_id,),
                )
            cur.execute(
                """UPDATE document_chunks SET active = false WHERE document_version_id IN
                (SELECT id FROM document_versions WHERE connection_id = %s)""",
                (connection_id,),
            )
            cur.execute(
                "UPDATE document_versions SET active = false WHERE connection_id = %s",
                (connection_id,),
            )
            conn.commit()
            raise
        cur.execute(
            """UPDATE connections SET access_cipher = %s, refresh_cipher = %s,
                 access_expires_at = %s, site_name = %s, site_url = %s,
                 grant_status = 'active' WHERE id = %s""",
            (
                access_cipher,
                new_refresh_cipher,
                expires_at,
                site["name"],
                site["url"],
                connection_id,
            ),
        )
    return {"id": str(connection_id), "grant_status": "active"}
