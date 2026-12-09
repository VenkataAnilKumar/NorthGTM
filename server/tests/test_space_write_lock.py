# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

import os
import sys
from types import SimpleNamespace

os.environ.setdefault("database_url", "sqlite:////private/tmp/northgtm_space_lock_test.db")

from app.domains.space.service import apply_service


class _FakeUrl:
    def __init__(self, backend_name: str) -> None:
        self.backend_name = backend_name

    def get_backend_name(self) -> str:
        return self.backend_name


def test_space_write_lock_uses_thread_lock_for_non_postgres(monkeypatch):
    class FakeEngine:
        url = _FakeUrl("sqlite")

        def connect(self):  # pragma: no cover - should not be called.
            raise AssertionError("non-Postgres lock should not open a DB connection")

    monkeypatch.setitem(sys.modules, "app.core.database", SimpleNamespace(engine=FakeEngine()))

    with apply_service.space_write_lock("space_a"):
        pass


def test_space_write_lock_uses_postgres_advisory_lock(monkeypatch):
    calls: list[tuple[str, dict[str, int]]] = []

    class FakeConnection:
        def execute(self, statement, params):
            calls.append((str(statement), dict(params)))

        def close(self):
            calls.append(("close", {}))

    class FakeEngine:
        url = _FakeUrl("postgresql")

        def connect(self):
            return FakeConnection()

    monkeypatch.setitem(sys.modules, "app.core.database", SimpleNamespace(engine=FakeEngine()))

    with apply_service.space_write_lock("space_a"):
        pass

    assert calls[0][0] == "SELECT pg_advisory_lock(:lock_key)"
    assert calls[1][0] == "SELECT pg_advisory_unlock(:lock_key)"
    assert calls[0][1]["lock_key"] == calls[1][1]["lock_key"]
    assert calls[2] == ("close", {})
