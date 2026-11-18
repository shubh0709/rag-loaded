"""Temporary Atlassian failures must not revoke a stored grant."""

from types import SimpleNamespace
from unittest.mock import MagicMock
from uuid import uuid4

import httpx
import pytest
from fastapi import HTTPException

from app import connections
from app.identity import Identity


def test_token_endpoint_rejection_is_distinct_from_temporary_failure(monkeypatch):
    monkeypatch.setattr(
        connections,
        "oauth_settings",
        lambda: SimpleNamespace(atlassian_client_id="client", atlassian_client_secret="secret"),
    )
    monkeypatch.setattr(
        connections,
        "http_client",
        lambda: httpx.Client(transport=httpx.MockTransport(lambda request: httpx.Response(400))),
    )

    with pytest.raises(HTTPException) as error:
        connections._exchange({"grant_type": "refresh_token", "refresh_token": "old"})
    assert error.value.status_code == 400


def test_temporary_refresh_failure_keeps_connection_active(monkeypatch):
    viewer = Identity(uuid4(), uuid4(), "member", "viewer@example.test", "Workspace")
    connection_id = uuid4()
    cursor = MagicMock()
    cursor.__enter__.return_value = cursor
    cursor.fetchone.return_value = ("confluence", "site-a", b"refresh-token")
    connection = MagicMock()
    connection.__enter__.return_value = connection
    connection.cursor.return_value = cursor
    monkeypatch.setattr(connections, "connect", lambda: connection)
    monkeypatch.setattr(connections, "tenant_context", lambda cur, identity: None)
    monkeypatch.setattr(
        connections,
        "cipher",
        lambda: SimpleNamespace(decrypt=lambda token: b"refresh-token"),
    )
    monkeypatch.setattr(
        connections,
        "_exchange",
        MagicMock(side_effect=HTTPException(502, "Atlassian unavailable")),
    )

    with pytest.raises(HTTPException) as error:
        connections.refresh(viewer, connection_id)

    assert error.value.status_code == 502
    assert len(cursor.execute.call_args_list) == 1
    assert "FOR UPDATE" in cursor.execute.call_args_list[0].args[0]
