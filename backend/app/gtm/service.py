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
import json
import logging
import threading
import uuid
from collections.abc import Callable, Iterable
from datetime import UTC, datetime
from functools import partial
from pathlib import Path

from camel.models import BaseModelBackend, ModelFactory
from camel.types import ModelPlatformType
from northgtm_engine import AgentSpec, EngineError, RunResult
from northgtm_engine.camel_adapter import CamelRunner
from northgtm_gtm import (
    BrandVoice,
    Capability,
    Contact,
    IdealCustomerProfile,
    Playbook,
    PlaybookInputError,
    PlaybookRun,
    ResearchBrief,
    ReviewItem,
    ReviewStatus,
    SendPolicy,
    SpaceSettings,
    approve,
    check_capabilities,
    reject,
    restrict_to_opened_sources,
    run_playbook,
    scan_playbooks,
)
from pydantic import BaseModel, Field, model_validator

from app.component.environment import env
from app.gtm.fetch_tool import OpenedUrls, build_fetch_tool, safe_fetch
from app.gtm.store import (
    GtmStore,
    ReviewItemRecord,
    RunRecord,
    SpaceId,
    SpaceSettingsRecord,
    SpaceUsage,
)

logger = logging.getLogger("gtm")

FETCH_TOOL = "fetch_url"

# What GTM runs in this Brain really provide: the read-only fetch tool. A
# playbook that requires anything else is refused before it is stored.
PROVIDED_CAPABILITIES: frozenset[Capability] = frozenset(
    {Capability.WEB_FETCH}
)

MAX_ITERATIONS_ENV = "NORTHGTM_GTM_MAX_ITERATIONS"
DEFAULT_MAX_ITERATIONS = 20
RUN_TIMEOUT_ENV = "NORTHGTM_GTM_RUN_TIMEOUT_SECONDS"
DEFAULT_RUN_TIMEOUT_SECONDS = 600
# Local servers (Ollama and the like) often run on a CPU: a 7B model there
# writes a few tokens a second, so a brief needs minutes per model call.
LOCAL_MODEL_PLATFORMS = frozenset({"ollama", "lmstudio", "vllm", "sglang"})
LOCAL_RUN_TIMEOUT_SECONDS = 1800
LOCAL_MODEL_CALL_TIMEOUT_SECONDS = 600
LOCAL_MAX_OUTPUT_TOKENS = 2048
# Ollama's default context is 4,096 tokens; a 12,000-character page would
# nearly fill it and the server drops the overflow without saying so.
LOCAL_PAGE_MAX_CHARS = 3000
MAX_CONCURRENT_RUNS_ENV = "NORTHGTM_GTM_MAX_CONCURRENT_RUNS"
DEFAULT_MAX_CONCURRENT_RUNS = 2

TOO_MANY_RUNS_DETAIL = (
    "Too many runs in progress. Wait for one to finish or cancel it."
)


def _positive_int_env(name: str, default: int) -> int:
    """A positive integer setting. A missing value uses the default; an
    invalid one uses it too, with a warning."""
    raw = str(env(name, "") or "").strip()
    if not raw:
        return default
    try:
        value = int(raw)
    except ValueError:
        value = 0
    if value > 0:
        return value
    logger.warning(
        "%s=%r is not a positive integer; using %d", name, raw, default
    )
    return default


def gtm_max_iterations() -> int:
    """Cap on model calls per GTM agent turn (NORTHGTM_GTM_MAX_ITERATIONS)."""
    return _positive_int_env(MAX_ITERATIONS_ENV, DEFAULT_MAX_ITERATIONS)


def is_local_model(settings: ModelSettings) -> bool:
    return settings.model_platform.strip().lower() in LOCAL_MODEL_PLATFORMS


def gtm_run_timeout_seconds(local: bool = False) -> int:
    """Wall-clock limit for one run (NORTHGTM_GTM_RUN_TIMEOUT_SECONDS);
    longer by default for a local model."""
    default = (
        LOCAL_RUN_TIMEOUT_SECONDS if local else DEFAULT_RUN_TIMEOUT_SECONDS
    )
    return _positive_int_env(RUN_TIMEOUT_ENV, default)


def gtm_max_concurrent_runs() -> int:
    """Runs allowed in progress at once (NORTHGTM_GTM_MAX_CONCURRENT_RUNS)."""
    return _positive_int_env(
        MAX_CONCURRENT_RUNS_ENV, DEFAULT_MAX_CONCURRENT_RUNS
    )


# The research target itself: public, and searching for it is the job.
PUBLIC_INPUTS = frozenset({"company_domain"})


def withheld_inputs(inputs: dict[str, str]) -> list[str]:
    """Run input values the fetch tool must never put in a URL (see
    fetch_tool.check_not_leaking): every input except the company domain."""
    return [
        value
        for name, value in inputs.items()
        if name not in PUBLIC_INPUTS and value.strip()
    ]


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
    space_id: SpaceId | None = Field(
        default=None,
        description=(
            "Run in this Space: its send policy, ideal customer profile, "
            "offer and brand voice apply, and the run and its review item "
            "belong to it. Without one the run is in No Space."
        ),
    )
    send_policy: SendPolicy | None = Field(
        default=None,
        description=(
            "Only for runs without a Space; defaults apply when omitted. "
            "A run in a Space always uses the Space's send policy."
        ),
    )
    model: ModelSettings

    @model_validator(mode="after")
    def _one_policy_source(self) -> StartRunRequest:
        if self.space_id is not None and self.send_policy is not None:
            raise ValueError(
                "send_policy cannot be combined with space_id: "
                "the Space's send policy applies"
            )
        return self


# Space settings that fill a playbook input the caller left empty.
SPACE_INPUT_DEFAULTS = {"persona": "persona", "angle": "offer"}


class RunContext(BaseModel):
    """What a run uses beyond its request: the Space's context."""

    icp: IdealCustomerProfile | None = None
    brand_voice: BrandVoice | None = None
    context_versions: dict[str, str] = Field(default_factory=dict)


class UnknownPlaybookError(KeyError):
    pass


class InvalidPlaybookError(ValueError):
    """The playbook file exists but does not validate, so it cannot run."""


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
    extra: dict = {}
    if is_local_model(settings):
        # A MODEL_TIMEOUT set by the user wins; otherwise local models get
        # longer than the framework's 180 s per call.
        if not str(env("MODEL_TIMEOUT", "") or ""):
            extra["timeout"] = LOCAL_MODEL_CALL_TIMEOUT_SECONDS
        # Under a JSON format a small model sometimes never stops; the cap
        # ends that in minutes. A brief takes about 1,000 tokens.
        extra["model_config_dict"] = {"max_tokens": LOCAL_MAX_OUTPUT_TOKENS}
    return ModelFactory.create(
        model_platform=platform,
        model_type=settings.model_type,
        api_key=settings.api_key or None,
        url=settings.api_url or None,
        **extra,
    )


class _ResearchTools:
    """Gives the research step (and only it) the read-only fetch tool, and
    opens the company's homepage for it first.

    Small models often give up after one failed fetch, or never call the
    tool. Opening the homepage before the agent starts gives every brief at
    least one page it can cite; it is recorded as opened like any other.
    """

    def __init__(
        self,
        inner: CamelRunner,
        *,
        homepage: Callable[[], tuple[str, bool]] | None = None,
    ) -> None:
        self._inner = inner
        self._homepage = homepage

    async def run(
        self, agent: AgentSpec, prompt: str, output_type: type
    ) -> RunResult:
        if output_type is ResearchBrief:
            agent = agent.model_copy(update={"tools": [FETCH_TOOL]})
            if self._homepage is not None:
                page, opened = await asyncio.to_thread(self._homepage)
                prompt = homepage_block(page, opened) + prompt
        return await self._inner.run(agent, prompt, output_type)


HOMEPAGE_SOURCE_ID = "home"


def homepage_block(page: str, opened: bool) -> str:
    """The prompt text that hands the agent the company's homepage."""
    if not opened:
        return (
            "Opening the company's homepage failed:\n"
            f"{page}\n\n"
            f"Try other pages of the company's site with {FETCH_TOOL}.\n\n"
        )
    first = page.split("\n", 1)[0]
    url = (
        first.removeprefix("URL: ").strip()
        if first.startswith("URL: ")
        else ""
    )
    source = json.dumps(
        {
            "id": HOMEPAGE_SOURCE_ID,
            "title": "Homepage",
            "origin": "web",
            "url": url,
            "retrieved_at": datetime.now(UTC).isoformat(),
        }
    )
    return (
        "The company's homepage, already opened for you. Put this entry in "
        f'`sources` as it is, and list "{HOMEPAGE_SOURCE_ID}" in the '
        "source_ids of every claim you take from the page:\n"
        f"{source}\n"
        f"Open more pages with {FETCH_TOOL} if you need them.\n\n"
        f"{page}\n\n"
    )


def open_homepage(
    domain: str,
    opened: OpenedUrls,
    *,
    withheld: Iterable[str] = (),
    max_chars: int | None = None,
) -> tuple[str, bool]:
    """The homepage text (or why it failed), and whether a page opened."""
    before = len(opened.urls)
    page = safe_fetch(domain, opened, withheld=withheld, max_chars=max_chars)
    return page, len(opened.urls) > before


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
        self._run_tasks: dict[str, asyncio.Task] = {}
        interrupted = store.fail_interrupted()
        if interrupted:
            logger.warning(
                "marked %d interrupted GTM run(s) as failed", interrupted
            )

    # -- playbooks -----------------------------------------------------
    def _scan(self) -> tuple[list[Playbook], dict[str, str]]:
        """Valid playbooks, and the reason each invalid file was skipped.
        One bad file must not hide the others."""
        if not self._playbooks_dir.is_dir():
            return [], {}
        scan = scan_playbooks(self._playbooks_dir)
        for reason in scan.invalid.values():
            logger.warning("skipping invalid GTM playbook %s", reason)
        return scan.playbooks, scan.invalid

    def playbooks(self) -> list[Playbook]:
        return self._scan()[0]

    def playbook(self, playbook_id: str) -> Playbook:
        playbooks, invalid = self._scan()
        for item in playbooks:
            if item.id == playbook_id:
                return item
        if playbook_id in invalid:
            raise InvalidPlaybookError(
                f"playbook {playbook_id!r} is invalid: {invalid[playbook_id]}"
            )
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
        runs in a thread; only the launch happens on the loop.

        Raises TooManyRunsError, storing nothing, when
        NORTHGTM_GTM_MAX_CONCURRENT_RUNS runs are already in progress."""
        record, launch = await asyncio.to_thread(self._prepare_run, request)
        launch()
        return record

    def _apply_space(
        self, playbook: Playbook, request: StartRunRequest
    ) -> tuple[StartRunRequest, RunContext]:
        """The request as it will run: a Space's send policy, and its persona
        and offer for inputs the caller left empty; without a Space, the
        request's policy or the defaults."""
        if request.space_id is None:
            policy = request.send_policy or SendPolicy()
            return request.model_copy(
                update={"send_policy": policy}
            ), RunContext()
        settings = self.store.get_space_settings(request.space_id)
        from_space = {
            "persona": settings.icp.persona,
            "offer": settings.offer,
        }
        declared = {item.name for item in playbook.inputs}
        inputs = dict(request.inputs)
        for name, field in SPACE_INPUT_DEFAULTS.items():
            if (
                name in declared
                and not inputs.get(name, "").strip()
                and from_space[field]
            ):
                inputs[name] = from_space[field]
        effective = request.model_copy(
            update={"inputs": inputs, "send_policy": settings.send_policy}
        )
        context = RunContext(
            icp=settings.icp,
            brand_voice=settings.brand_voice,
            context_versions={
                "space_settings": f"{request.space_id}@{settings.revision}"
            },
        )
        return effective, context

    def _prepare_run(self, request: StartRunRequest):
        """Blocking half of start_run: returns the stored record and a
        ``launch`` callable that must run on the event loop."""
        from northgtm_gtm.runner import validate_inputs

        playbook = self.playbook(request.playbook_id)
        request, context = self._apply_space(playbook, request)
        validate_inputs(playbook, request.inputs)  # PlaybookInputError
        # MissingCapabilityError, before storing
        check_capabilities(playbook, PROVIDED_CAPABILITIES)
        model = self._model_builder(
            request.model
        )  # ValueError, before storing
        run_id = uuid.uuid4().hex[:12]
        stored = request.model_dump(
            mode="json", exclude={"model": {"api_key"}}
        )
        record = self.store.create_run(
            run_id,
            playbook.id,
            stored,
            max_running=gtm_max_concurrent_runs(),
            space_id=request.space_id,
        )  # TooManyRunsError, nothing stored

        def launch() -> None:
            task = asyncio.get_running_loop().create_task(
                self._execute(run_id, playbook, request, model, context)
            )
            self._tasks.add(task)
            self._run_tasks[run_id] = task

            def forget(done: asyncio.Task) -> None:
                self._tasks.discard(done)
                if self._run_tasks.get(run_id) is done:
                    del self._run_tasks[run_id]

            task.add_done_callback(forget)

        return record, launch

    async def cancel_run(self, run_id: str) -> RunRecord:
        """Cancel a running run: record ``cancelled`` first, then stop its
        task. Raises RunNotFoundError or RunNotRunningError (the run ended
        first, and its state stands). A cancelled run never queues an item:
        finish_run only changes runs that are still running."""
        record = await asyncio.to_thread(self.store.cancel_run, run_id)
        task = self._run_tasks.get(run_id)
        if task is not None and not task.done():
            task.cancel()
        return record

    async def wait_idle(self) -> None:
        while self._tasks:
            await asyncio.gather(*list(self._tasks), return_exceptions=True)

    async def _execute(
        self,
        run_id: str,
        playbook: Playbook,
        request: StartRunRequest,
        model: BaseModelBackend,
        context: RunContext | None = None,
    ) -> None:
        context = context or RunContext()
        opened = OpenedUrls()
        local = is_local_model(request.model)
        max_chars = LOCAL_PAGE_MAX_CHARS if local else None
        withheld = withheld_inputs(request.inputs)
        domain = request.inputs.get("company_domain", "").strip()
        runner = _ResearchTools(
            CamelRunner(
                lambda _spec: model,
                tools={
                    FETCH_TOOL: build_fetch_tool(
                        opened, withheld=withheld, max_chars=max_chars
                    )
                },
                max_iteration=gtm_max_iterations(),
            ),
            homepage=(
                (
                    lambda: open_homepage(
                        domain, opened, withheld=withheld, max_chars=max_chars
                    )
                )
                if domain
                else None
            ),
        )
        limit = gtm_run_timeout_seconds(local)
        deadline = asyncio.timeout(limit)
        try:
            async with deadline:
                result: PlaybookRun = await run_playbook(
                    playbook,
                    request.inputs,
                    runner,
                    policy=request.send_policy or SendPolicy(),
                    contact=request.contact,
                    now=datetime.now(UTC),
                    run_id=run_id,
                    verify_brief=lambda brief: restrict_to_opened_sources(
                        brief, opened.urls
                    ),
                    capabilities=PROVIDED_CAPABILITIES,
                    icp=context.icp,
                    brand_voice=context.brand_voice,
                    context_versions=context.context_versions,
                )
            await asyncio.to_thread(self.store.finish_run, run_id, result)
        except TimeoutError as error:
            if not deadline.expired():  # raised by the run itself
                logger.exception("GTM run %s crashed", run_id)
                message = f"unexpected error: {error}"
            else:
                message = f"Timed out after {limit} seconds"
            await asyncio.to_thread(self.store.fail_run, run_id, message)
        except asyncio.CancelledError:
            # cancel_run already recorded "cancelled". A cancel from anywhere
            # else (shutdown) leaves the run "running" for startup recovery.
            raise
        except (PlaybookInputError, EngineError) as error:
            await asyncio.to_thread(self.store.fail_run, run_id, str(error))
        except Exception as error:  # never leave a run stuck in "running"
            logger.exception("GTM run %s crashed", run_id)
            await asyncio.to_thread(
                self.store.fail_run, run_id, f"unexpected error: {error}"
            )

    # -- review --------------------------------------------------------
    def review_items(
        self,
        status: ReviewStatus | None,
        *,
        space_id: str | None = None,
        include_no_space: bool = False,
    ) -> list[ReviewItemRecord]:
        return self.store.list_review_items(
            status, space_id=space_id, include_no_space=include_no_space
        )

    def review_views(
        self,
        status: ReviewStatus | None,
        *,
        space_id: str | None = None,
        include_no_space: bool = False,
    ):
        return self.store.list_review_views(
            status, space_id=space_id, include_no_space=include_no_space
        )

    # -- Spaces --------------------------------------------------------
    def space_settings(self, space_id: str) -> SpaceSettingsRecord:
        return self.store.get_space_settings(space_id)

    def save_space_settings(
        self, space_id: str, settings: SpaceSettings
    ) -> tuple[SpaceSettingsRecord, int]:
        """Save, and check the Space's pending drafts again (see GtmStore)."""
        return self.store.save_space_settings(space_id, settings)

    def move_runs(self, space_id: str, run_ids: list[str]) -> tuple[int, int]:
        return self.store.move_runs(space_id, run_ids)

    def space_usage(self, space_id: str) -> SpaceUsage:
        """Runs, drafts and accounts in the Space, counted locally."""
        return self.store.space_usage(space_id)

    def no_space_usage(self) -> SpaceUsage:
        """Runs, drafts and accounts in No Space, counted locally."""
        return self.store.no_space_usage()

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
