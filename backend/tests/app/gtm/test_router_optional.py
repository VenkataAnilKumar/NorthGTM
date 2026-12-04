# ========= Copyright 2025-2026 @ NorthGTM.ai All Rights Reserved. =========
# Licensed under the Apache License, Version 2.0 (the "License");
# you may not use this file except in compliance with the License.
# You may obtain a copy of the License at
#
#     http://www.apache.org/licenses/LICENSE-2.0
#
# Unless required by applicable law or agreed to in writing, software
# distributed under the License is distributed on an "AS IS" BASIS,
# WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
# See the License for the specific language governing permissions and
# limitations under the License.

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
