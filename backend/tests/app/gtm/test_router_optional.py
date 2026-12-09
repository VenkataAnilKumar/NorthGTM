# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""The GTM router is optional only when the northgtm libraries are missing."""

import builtins

import pytest
from fastapi import FastAPI

from app.router import register_routers


def _break_import(monkeypatch, error):
    real = builtins.__import__

    def fake(name, globals=None, locals=None, fromlist=(), level=0):
        if name == "app.controller" and "gtm_controller" in (fromlist or ()):
            raise error
        return real(name, globals, locals, fromlist, level)

    monkeypatch.setattr(builtins, "__import__", fake)


def test_missing_northgtm_libraries_disable_gtm_only(monkeypatch):
    _break_import(monkeypatch, ModuleNotFoundError("no", name="northgtm_gtm"))
    app = FastAPI()
    register_routers(app)  # must not raise
    assert not any(r.path.startswith("/gtm") for r in app.routes)


def test_other_import_errors_are_not_swallowed(monkeypatch):
    _break_import(monkeypatch, ModuleNotFoundError("no", name="app.typo"))
    with pytest.raises(ModuleNotFoundError):
        register_routers(FastAPI())
