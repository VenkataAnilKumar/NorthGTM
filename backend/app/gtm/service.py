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

"""Runs GTM playbooks in the background and serves the review queue."""

from __future__ import annotations

import asyncio
import logging
import threading
import uuid
from datetime import UTC, datetime
from functools import partial
from pathlib import Path

from camel.models import BaseModelBackend, ModelFactory
from camel.types import ModelPlatformType
from northgtm_engine import AgentSpec, EngineError, RunResult
from northgtm_engine.camel_adapter import CamelRunner
from northgtm_gtm import (
    Contact,
    Playbook,
    PlaybookInputError,
    PlaybookRun,
    ResearchBrief,
    ReviewItem,
    ReviewStatus,
    SendPolicy,
    approve,
    load_playbooks,
    reject,
    restrict_to_opened_sources,
    run_playbook,
)
from pydantic import BaseModel, Field

from app.component.environment import env
from app.gtm.fetch_tool import OpenedUrls, build_fetch_tool
from app.gtm.store import GtmStore, ReviewItemRecord, RunRecord

logger = logging.getLogger("gtm")

FETCH_TOOL = "fetch_url"


class ModelSettings(BaseModel):
    """The same fields the /chat endpoint takes to choose a model."""

    model_platform: str = Field(min_length=1)
    model_type: str = Field(min_length=1)
    api_key: str = Field(default="", repr=False)
    api_url: str | None = None


class StartRunRequest(BaseModel):
    playbook_id: str
    inputs: dict[str, str] = Field(default_factory=dict)
    contact: Contact
    send_policy: SendPolicy = Field(default_factory=SendPolicy)
    model: ModelSettings


class UnknownPlaybookError(KeyError):
    pass


def default_playbooks_dir() -> Path:
    configured = str(env("NORTHGTM_PLAYBOOKS_DIR", "")).strip()
    if configured:
        return Path(configured).expanduser()
    # backend/app/gtm/service.py -> repository root / content / playbooks
    return Path(__file__).resolve().parents[3] / "content" / "playbooks"


def default_db_path() -> Path:
    configured = str(env("NORTHGTM_GTM_DB_PATH", "")).strip()
    if configured:
        return Path(configured).expanduser()
    return Path.home() / ".northgtm" / "gtm.sqlite3"


def build_model(settings: ModelSettings) -> BaseModelBackend:
    try:
        platform = ModelPlatformType(settings.model_platform.lower())
    except ValueError as error:
        raise ValueError(
            f"unknown model_platform {settings.model_platform!r}"
        ) from error
    return ModelFactory.create(
        model_platform=platform,
        model_type=settings.model_type,
        api_key=settings.api_key or None,
        url=settings.api_url or None,
    )


class _ResearchTools:
    """Gives the research step (and only it) the read-only fetch tool."""

    def __init__(self, inner: CamelRunner) -> None:
        self._inner = inner

    async def run(
        self, agent: AgentSpec, prompt: str, output_type: type
    ) -> RunResult:
        if output_type is ResearchBrief:
            agent = agent.model_copy(update={"tools": [FETCH_TOOL]})
        return await self._inner.run(agent, prompt, output_type)


class GtmService:
    def __init__(
        self,
        store: GtmStore,
        playbooks_dir: Path,
        model_builder=build_model,
    ) -> None:
        self.store = store
        self._playbooks_dir = playbooks_dir
        self._model_builder = model_builder
        self._tasks: set[asyncio.Task] = set()
        interrupted = store.fail_interrupted()
        if interrupted:
            logger.warning(
                "marked %d interrupted GTM run(s) as failed", interrupted
            )

    # -- playbooks -----------------------------------------------------
    def playbooks(self) -> list[Playbook]:
        if not self._playbooks_dir.is_dir():
            return []
        return load_playbooks(self._playbooks_dir)

    def playbook(self, playbook_id: str) -> Playbook:
        for item in self.playbooks():
            if item.id == playbook_id:
                return item
        raise UnknownPlaybookError(playbook_id)

    # -- runs ----------------------------------------------------------
    def start_run(self, request: StartRunRequest) -> RunRecord:
        """Validate, record and launch a run. Raises before anything is stored
        for an unknown playbook, bad inputs or an unknown model platform.
        Must be called on the event loop thread (it launches the run task)."""
        record, launch = self._prepare_run(request)
        launch()
        return record

    async def start_run_async(self, request: StartRunRequest) -> RunRecord:
        """Like start_run, but the blocking work (playbook files, SQLite)
        runs in a thread; only the launch happens on the loop."""
        record, launch = await asyncio.to_thread(self._prepare_run, request)
        launch()
        return record

    def _prepare_run(self, request: StartRunRequest):
        """Blocking half of start_run: returns the stored record and a
        ``launch`` callable that must run on the event loop."""
        from northgtm_gtm.runner import validate_inputs

        playbook = self.playbook(request.playbook_id)
        validate_inputs(playbook, request.inputs)  # PlaybookInputError
        model = self._model_builder(
            request.model
        )  # ValueError, before storing
        run_id = uuid.uuid4().hex[:12]
        stored = request.model_dump(
            mode="json", exclude={"model": {"api_key"}}
        )
        record = self.store.create_run(run_id, playbook.id, stored)

        def launch() -> None:
            task = asyncio.get_running_loop().create_task(
                self._execute(run_id, playbook, request, model)
            )
            self._tasks.add(task)
            task.add_done_callback(self._tasks.discard)

        return record, launch

    async def wait_idle(self) -> None:
        while self._tasks:
            await asyncio.gather(*list(self._tasks), return_exceptions=True)

    async def _execute(
        self,
        run_id: str,
        playbook: Playbook,
        request: StartRunRequest,
        model: BaseModelBackend,
    ) -> None:
        opened = OpenedUrls()
        runner = _ResearchTools(
            CamelRunner(
                lambda _spec: model,
                tools={FETCH_TOOL: build_fetch_tool(opened)},
            )
        )
        try:
            result: PlaybookRun = await run_playbook(
                playbook,
                request.inputs,
                runner,
                policy=request.send_policy,
                contact=request.contact,
                now=datetime.now(UTC),
                run_id=run_id,
                verify_brief=lambda brief: restrict_to_opened_sources(
                    brief, opened.urls
                ),
            )
            await asyncio.to_thread(self.store.finish_run, run_id, result)
        except (PlaybookInputError, EngineError) as error:
            await asyncio.to_thread(self.store.fail_run, run_id, str(error))
        except Exception as error:  # never leave a run stuck in "running"
            logger.exception("GTM run %s crashed", run_id)
            await asyncio.to_thread(
                self.store.fail_run, run_id, f"unexpected error: {error}"
            )

    # -- review --------------------------------------------------------
    def review_items(
        self, status: ReviewStatus | None
    ) -> list[ReviewItemRecord]:
        return self.store.list_review_items(status)

    def review_views(self, status: ReviewStatus | None):
        return self.store.list_review_views(status)

    def approve(self, item_id: str, reviewer: str) -> ReviewItem:
        return self.store.decide(
            item_id, partial(approve, reviewer=reviewer, at=datetime.now(UTC))
        )

    def reject(self, item_id: str, reviewer: str, reason: str) -> ReviewItem:
        return self.store.decide(
            item_id,
            partial(
                reject, reviewer=reviewer, at=datetime.now(UTC), reason=reason
            ),
        )


_service: GtmService | None = None
_service_lock = threading.Lock()


def get_gtm_service() -> GtmService:
    global _service
    with _service_lock:
        if _service is None:
            _service = GtmService(
                GtmStore(default_db_path()), default_playbooks_dir()
            )
        return _service
