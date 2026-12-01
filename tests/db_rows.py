"""Assertions for SQL queries that must return a row in integration tests."""

from typing import Any


def required_row(cursor: Any) -> Any:
    row = cursor.fetchone()
    assert row is not None
    return row
