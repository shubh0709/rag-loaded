"""Expired Confluence access tokens are renewed before chat checks access."""

from datetime import UTC, datetime, timedelta
from unittest.mock import MagicMock
from uuid import uuid4

from fastapi import HTTPException

from app import retrieval
from app.identity import Identity


def test_chat_grant_check_refreshes_expired_access_token(monkeypatch):
    viewer = Identity(uuid4(), uuid4(), "member", "viewer@example.test", "Workspace")
    connection_id = uuid4()
    expired = datetime.now(UTC) - timedelta(minutes=1)
    renewed = datetime.now(UTC) + timedelta(hours=1)
    rows = [(connection_id, "site-a", b"old-token", expired)]
    cursor = MagicMock()
    cursor.__enter__.return_value = cursor

    def fetchall():
        if "SELECT id" in cursor.execute.call_args.args[0]:
            return rows
        return [(cloud_id, token, expiry) for _, cloud_id, token, expiry in rows]

    cursor.fetchall.side_effect = fetchall
    connection = MagicMock()
    connection.__enter__.return_value = connection
    connection.cursor.return_value = cursor
    monkeypatch.setattr(retrieval, "connect", lambda: connection)
    monkeypatch.setattr(retrieval, "tenant_context", lambda cur, identity: None)

    def refresh(identity, cid):
        assert identity == viewer and cid == connection_id
        rows[:] = [(connection_id, "site-a", b"new-token", renewed)]

    refreshed = MagicMock(side_effect=refresh)
    monkeypatch.setattr(retrieval.connections, "refresh", refreshed)

    assert retrieval.has_viewer_grant(viewer)
    assert retrieval._viewer_grants(viewer) == {"site-a": b"new-token"}
    refreshed.assert_called_once_with(viewer, connection_id)


def test_failed_refresh_does_not_restore_access(monkeypatch):
    viewer = Identity(uuid4(), uuid4(), "member", "viewer@example.test", "Workspace")
    expired = datetime.now(UTC) - timedelta(minutes=1)
    monkeypatch.setattr(
        retrieval,
        "_viewer_grant_rows",
        lambda identity: [(uuid4(), "site-a", b"old-token", expired)],
    )
    monkeypatch.setattr(
        retrieval.connections,
        "refresh",
        MagicMock(side_effect=HTTPException(400, "Grant revoked")),
    )

    assert not retrieval.has_viewer_grant(viewer)
