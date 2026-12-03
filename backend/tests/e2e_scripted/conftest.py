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

"""Fixtures for the scripted-model end-to-end tests.

One fake model server and one real Brain process are shared by the tests in a
module (starting the Brain takes a few seconds). Every test uses its own
Session ids and workspace, and starts with an empty model script.
"""

from __future__ import annotations

from collections.abc import Iterator
from pathlib import Path

import pytest

from .brain import Brain
from .fake_openai import FakeOpenAI


@pytest.fixture(scope="module")
def fake_model() -> Iterator[FakeOpenAI]:
    with FakeOpenAI() as server:
        yield server


@pytest.fixture(scope="module")
def brain(
    fake_model: FakeOpenAI, tmp_path_factory: pytest.TempPathFactory
) -> Iterator[Brain]:
    instance = Brain(tmp_path_factory.mktemp("brain"), fake_model.base_url)
    instance.start()
    try:
        yield instance
    finally:
        instance.stop()


@pytest.fixture(autouse=True)
def clean_script(fake_model: FakeOpenAI) -> None:
    fake_model.reset()


@pytest.fixture
def workspace(brain: Brain, request: pytest.FixtureRequest) -> Path:
    return brain.new_workspace(request.node.name[:60])


@pytest.fixture
def fresh_brain(fake_model: FakeOpenAI, tmp_path: Path) -> Iterator[Brain]:
    """A Brain of its own, for tests that restart or kill the process."""
    instance = Brain(tmp_path, fake_model.base_url)
    instance.start()
    try:
        yield instance
    finally:
        instance.stop()
