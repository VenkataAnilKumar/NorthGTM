# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""Runs GTM playbooks in the background and serves the review queue."""

from __future__ import annotations

import asyncio
import json
import logging
import threading
import uuid
from collections.abc import Awaitable, Callable, Iterable, Sequence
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
    EditChange,
    IdealCustomerProfile,
    MissingCapabilityError,
    Playbook,
    PlaybookInputError,
    PlaybookRun,
    ResearchBrief,
    ResearchLimits,
    ReviewItem,
    ReviewStatus,
    SendPolicy,
    SpaceSettings,
    apply_edit,
    approve,
    check_capabilities,
    check_quotes,
    current_output,
    discard_edit,
    is_digest,
    needs_contact,
    normalize_domain,
    reject,
    restrict_to_opened_sources,
    run_digest,
    run_playbook,
    scan_playbooks,
)
from northgtm_gtm.digest import (
    PipelineDigest,
    build_digest,
    compute_figures,
    digest_markdown,
)
from pydantic import BaseModel, Field, model_validator

from app.component.environment import env
from app.gtm.browser_tool import (
    BrowserEndpoint,
    browser_endpoint,
    build_browser_tool,
)
from app.gtm.campaigns import CampaignQueue
from app.gtm.deals_store import DealStore, ExportNotFoundError
from app.gtm.exports import battlecard_markdown, export_name, launch_kit_pptx
from app.gtm.fetch_tool import (
    OpenedUrls,
    RunBudget,
    build_fetch_tool,
    safe_fetch,
)
from app.gtm.lists import ListStore
from app.gtm.search_tool import SearchSettings, build_search_tool
from app.gtm.site_rules import SiteAccess
from app.gtm.store import (
    GtmStore,
    ReviewItemRecord,
    RunRecord,
    SpaceId,
    SpaceSettingsRecord,
    SpaceUsage,
)
from app.utils.data_home import data_home

logger = logging.getLogger("gtm")

FETCH_TOOL = "fetch_url"
SEARCH_TOOL = "search_web"
BROWSER_TOOL = "open_in_browser"

# Per run, counting the homepage; local models get fewer, because each page
# and result list fills a small context.
MAX_PAGES = 12
LOCAL_MAX_PAGES = 5
MAX_SEARCHES = 5
LOCAL_MAX_SEARCHES = 2
MAX_SEARCH_RESULTS = 10
LOCAL_MAX_SEARCH_RESULTS = 5

SEARCH_SETTING = "Settings > Connectors > Web search"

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


# The input naming what a run researches: public, and opening and searching
# for it is the job. A playbook names at most one of them.
PUBLIC_INPUTS = frozenset(
    {"company_domain", "competitor_domain", "launch_url"}
)


def run_target(inputs: dict[str, str]) -> tuple[str, str]:
    """The research target's input name and value, or empty strings."""
    for name in ("company_domain", "competitor_domain", "launch_url"):
        value = inputs.get(name, "").strip()
        if value:
            return name, value
    return "", ""


def withheld_inputs(inputs: dict[str, str]) -> list[str]:
    """Run input values the fetch tool must never put in a URL (see
    fetch_tool.check_not_leaking): every input except the research target."""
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
    contact: Contact | None = Field(
        default=None,
        description="Who a draft or sequence is for; battlecard and launch "
        "kit runs have none.",
    )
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
    search: SearchSettings | None = Field(
        default=None,
        description=(
            "The search provider for this run; without one the run has no "
            "search. Only the provider name is stored."
        ),
    )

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
    offer: str = Field(
        default="",
        description="The Space's Offer: the only facts a battlecard states "
        "about the seller.",
    )
    context_versions: dict[str, str] = Field(default_factory=dict)


def provided_capabilities(request: StartRunRequest) -> set[Capability]:
    """What this Brain provides to the run: the fetch tool always, search
    when the request names a provider, the browser inside the desktop app."""
    provided = {Capability.WEB_FETCH}
    if request.search is not None:
        provided.add(Capability.SEARCH)
    if browser_endpoint() is not None:
        provided.add(Capability.BROWSER)
    return provided


def granted_capabilities(
    playbook: Playbook, request: StartRunRequest
) -> set[Capability]:
    """The capabilities the run gets tools for: those the playbook requires
    or uses that this Brain provides. Raises MissingCapabilityError when a
    required one is missing; for search the error names the setting."""
    provided = provided_capabilities(request)
    if Capability.SEARCH in playbook.requires and (
        Capability.SEARCH not in provided
    ):
        raise MissingCapabilityError(
            f"playbook {playbook.id!r} requires search: set a search "
            f"provider in {SEARCH_SETTING}"
        )
    check_capabilities(playbook, provided)
    return provided & (set(playbook.requires) | set(playbook.uses))


class UnknownPlaybookError(KeyError):
    pass


class ExportNotAvailableError(ValueError):
    """The review item has no file of the asked format, or isn't approved."""


EXPORT_MEDIA_TYPES = {
    "md": "text/markdown; charset=utf-8",
    "pptx": "application/vnd.openxmlformats-officedocument."
    "presentationml.presentation",
}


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
    return data_home() / ".northgtm" / "gtm.sqlite3"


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
    """Gives the research step (and only it) the run's read-only research
    tools, and opens the company's homepage for it first.

    Small models often give up after one failed fetch, or never call the
    tool. Opening the homepage before the agent starts gives every brief at
    least one page it can cite; it is recorded as opened like any other.
    """

    def __init__(
        self,
        inner: CamelRunner,
        *,
        tools: list[str],
        homepage: Callable[[], tuple[str, bool]] | None = None,
        page_name: str = "the company's homepage",
    ) -> None:
        self._inner = inner
        self._tools = tools
        self._homepage = homepage
        self._page_name = page_name

    async def run(
        self, agent: AgentSpec, prompt: str, output_type: type
    ) -> RunResult:
        if output_type is ResearchBrief:
            agent = agent.model_copy(update={"tools": self._tools})
            if self._homepage is not None:
                page, opened = await asyncio.to_thread(self._homepage)
                prompt = (
                    homepage_block(page, opened, self._tools, self._page_name)
                    + prompt
                )
        return await self._inner.run(agent, prompt, output_type)


HOMEPAGE_SOURCE_ID = "home"


def _more_pages_line(tools: Sequence[str]) -> str:
    """Which of the run's tools find and open more pages."""
    openers = " or ".join(t for t in (FETCH_TOOL, BROWSER_TOOL) if t in tools)
    line = f"Open more pages with {openers}"
    if SEARCH_TOOL in tools:
        line += (
            f", and find pages beyond the company's site with {SEARCH_TOOL}"
        )
    return line + "."


def homepage_block(
    page: str,
    opened: bool,
    tools: Sequence[str] = (FETCH_TOOL,),
    page_name: str = "the company's homepage",
) -> str:
    """The prompt text that hands the agent the page the run researches:
    the company's homepage, or the launch page."""
    if not opened:
        return (
            f"Opening {page_name} failed:\n"
            f"{page}\n\n"
            f"{_more_pages_line(tools)}\n\n"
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
            "title": "Homepage"
            if page_name == "the company's homepage"
            else page_name.removeprefix("the ").capitalize(),
            "origin": "web",
            "url": url,
            "retrieved_at": datetime.now(UTC).isoformat(),
        }
    )
    return (
        f"{page_name[0].upper()}{page_name[1:]}, already opened for you. "
        "Put this entry in "
        f'`sources` as it is, and list "{HOMEPAGE_SOURCE_ID}" in the '
        "source_ids of every claim you take from the page:\n"
        f"{source}\n"
        f"{_more_pages_line(tools)}\n\n"
        f"{page}\n\n"
    )


def open_homepage(
    domain: str,
    opened: OpenedUrls,
    *,
    site: SiteAccess,
    budget: RunBudget,
    withheld: Iterable[str] = (),
    max_chars: int | None = None,
) -> tuple[str, bool]:
    """The homepage text (or why it failed), and whether a page opened."""
    before = len(opened.urls)
    page = safe_fetch(
        domain,
        opened,
        site=site,
        budget=budget,
        withheld=withheld,
        max_chars=max_chars,
    )
    return page, len(opened.urls) > before


def build_research_tools(
    granted: set[Capability],
    request: StartRunRequest,
    opened: OpenedUrls,
    *,
    site: SiteAccess,
    budget: RunBudget,
    browser: BrowserEndpoint | None,
    local: bool,
) -> dict:
    """The research tools for the granted capabilities, sharing one record
    of opened pages, one budget and one view of the site rules."""
    withheld = withheld_inputs(request.inputs)
    max_chars = LOCAL_PAGE_MAX_CHARS if local else None
    tools = {
        FETCH_TOOL: build_fetch_tool(
            opened,
            site=site,
            budget=budget,
            withheld=withheld,
            max_chars=max_chars,
        )
    }
    if Capability.SEARCH in granted and request.search is not None:
        tools[SEARCH_TOOL] = build_search_tool(
            request.search,
            budget=budget,
            withheld=withheld,
            max_results=(
                LOCAL_MAX_SEARCH_RESULTS if local else MAX_SEARCH_RESULTS
            ),
        )
    if Capability.BROWSER in granted and browser is not None:
        tools[BROWSER_TOOL] = build_browser_tool(
            opened,
            endpoint=browser,
            site=site,
            budget=budget,
            withheld=withheld,
            max_chars=max_chars,
        )
    return tools


class GtmService:
    def __init__(
        self,
        store: GtmStore,
        playbooks_dir: Path,
        model_builder=build_model,
    ) -> None:
        self.store = store
        self.deals = DealStore(store)
        self.lists = ListStore(store)
        self._playbooks_dir = playbooks_dir
        self._model_builder = model_builder
        self._tasks: set[asyncio.Task] = set()
        self._run_tasks: dict[str, asyncio.Task] = {}
        interrupted = store.fail_interrupted()
        if interrupted:
            logger.warning(
                "marked %d interrupted GTM run(s) as failed", interrupted
            )
        # After fail_interrupted, so a restart's cut-off runs count as ended.
        self.campaigns = CampaignQueue(self)
        interrupted = store.interrupt_firings()
        if interrupted:
            logger.warning(
                "marked %d schedule firing(s) interrupted after a restart",
                interrupted,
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

    async def start_run_async(
        self, request: StartRunRequest, started_by_agent: bool = False
    ) -> RunRecord:
        """Like start_run, but the blocking work (playbook files, SQLite)
        runs in a thread; only the launch happens on the loop.

        Raises TooManyRunsError, storing nothing, when
        NORTHGTM_GTM_MAX_CONCURRENT_RUNS runs are already in progress."""
        record, launch = await asyncio.to_thread(
            partial(
                self._prepare_run, request, started_by_agent=started_by_agent
            )
        )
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
            offer=settings.offer,
            context_versions={
                "space_settings": f"{request.space_id}@{settings.revision}"
            },
        )
        return effective, context

    def _prepare_run(
        self,
        request: StartRunRequest,
        campaign: tuple[str, str] | None = None,
        schedule_name: str | None = None,
        started_by_agent: bool = False,
    ):
        """Blocking half of start_run: returns the stored record and a
        ``launch`` callable that must run on the event loop. ``campaign`` is
        the campaign and campaign run starting it, and ``schedule_name`` the
        schedule, when one is; ``started_by_agent`` marks a run an agent
        started over MCP, directly or through a campaign run."""
        from northgtm_gtm.runner import validate_inputs

        playbook = self.playbook(request.playbook_id)
        request, context = self._apply_space(playbook, request)
        validate_inputs(playbook, request.inputs)  # PlaybookInputError
        digest: PipelineDigest | None = None
        digest_deals: list[list[str]] | None = None
        export_name: str | None = None
        if is_digest(playbook):
            if request.contact is not None:
                raise PlaybookInputError(
                    f"playbook {playbook.id!r} takes no contact"
                )
            digest, digest_deals = self._digest_figures(
                playbook, request.space_id, request.inputs
            )
            export_name = digest.export.name
        elif needs_contact(playbook) != (request.contact is not None):
            raise PlaybookInputError(
                f"playbook {playbook.id!r} "
                + (
                    "needs a contact"
                    if request.contact is None
                    else "takes no contact"
                )
            )
        # MissingCapabilityError, before storing
        granted = granted_capabilities(playbook, request)
        model = self._model_builder(
            request.model
        )  # ValueError, before storing
        run_id = uuid.uuid4().hex[:12]
        stored = request.model_dump(
            mode="json",
            exclude={
                "model": {"api_key"},
                "search": {"url", "api_key", "engine_id"},
            },
        )
        record = self.store.create_run(
            run_id,
            playbook.id,
            stored,
            max_running=gtm_max_concurrent_runs(),
            space_id=request.space_id,
            campaign_id=campaign[0] if campaign else None,
            campaign_run_id=campaign[1] if campaign else None,
            digest_deals=digest_deals,
            export_name=export_name,
            schedule_name=schedule_name,
            started_by_agent=started_by_agent,
        )  # TooManyRunsError, nothing stored

        def launch() -> None:
            task = asyncio.get_running_loop().create_task(
                self._execute_digest(
                    run_id, playbook, request, model, context, digest
                )
                if digest is not None
                else self._execute(
                    run_id, playbook, request, model, context, granted
                )
            )
            self._tasks.add(task)
            self._run_tasks[run_id] = task

            def forget(done: asyncio.Task) -> None:
                self._tasks.discard(done)
                if self._run_tasks.get(run_id) is done:
                    del self._run_tasks[run_id]
                # A slot is free: a campaign may start its next account.
                self.campaigns.schedule_pump()

            task.add_done_callback(forget)

        return record, launch

    def _digest_figures(
        self, playbook: Playbook, space_id: str | None, inputs: dict[str, str]
    ) -> tuple[PipelineDigest, list[list[str]]]:
        """The digest's figures for the export in ``inputs``, compared with
        the previous export from the same source, under the Space's stage
        marks as they are now; and every figure's deals as JSON, by deal ID.
        Raises PlaybookInputError for a run without a Space or an export
        that isn't in the Space."""
        if space_id is None:
            raise PlaybookInputError(
                f"playbook {playbook.id!r} runs in a Space"
            )
        export_id = inputs.get("export", "").strip()
        try:
            export = self.deals.get_export(export_id)
        except ExportNotFoundError:
            export = None
        if export is None or export.space_id != space_id:
            raise PlaybookInputError(
                f"export {export_id!r} is not in this Space"
            )
        previous = self.deals.previous_export(export)
        figures = compute_figures(
            self.deals.deals(export.id),
            self.deals.deals(previous.id) if previous is not None else None,
            self.deals.marks(space_id),
            export.loaded_at,
        )
        digest = build_digest(
            export.ref(),
            previous.ref() if previous is not None else None,
            figures,
            missing_amount=export.missing_amount,
            missing_close_date=export.missing_close_date,
        )
        deals = [
            [
                deal.model_dump_json()
                for deal in sorted(figure.deals, key=lambda d: d.deal_id)
            ]
            for figure in figures
        ]
        return digest, deals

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
        context: RunContext,
        granted: set[Capability],
    ) -> None:
        opened = OpenedUrls()
        local = is_local_model(request.model)
        max_chars = LOCAL_PAGE_MAX_CHARS if local else None
        withheld = withheld_inputs(request.inputs)
        target_input, target = run_target(request.inputs)
        launch = target_input == "launch_url"
        site = SiteAccess()
        searches = LOCAL_MAX_SEARCHES if local else MAX_SEARCHES
        budget = RunBudget(
            pages=LOCAL_MAX_PAGES if local else MAX_PAGES,
            searches=searches if Capability.SEARCH in granted else 0,
        )
        tools = build_research_tools(
            granted,
            request,
            opened,
            site=site,
            budget=budget,
            browser=browser_endpoint(),
            local=local,
        )
        runner = _ResearchTools(
            CamelRunner(
                lambda _spec: model,
                tools=tools,
                max_iteration=gtm_max_iterations(),
            ),
            tools=list(tools),
            homepage=(
                (
                    lambda: open_homepage(
                        target,
                        opened,
                        site=site,
                        budget=budget,
                        withheld=withheld,
                        max_chars=max_chars,
                    )
                )
                if target
                else None
            ),
            page_name="the launch page"
            if launch
            else "the company's homepage",
        )
        await self._guarded(
            run_id,
            gtm_run_timeout_seconds(local),
            lambda: run_playbook(
                playbook,
                request.inputs,
                runner,
                policy=request.send_policy or SendPolicy(),
                contact=request.contact,
                account_id=(
                    None
                    if request.contact is not None
                    else normalize_domain(target)
                ),
                offer=context.offer,
                now=datetime.now(UTC),
                run_id=run_id,
                verify_brief=lambda brief: check_quotes(
                    restrict_to_opened_sources(brief, opened.urls),
                    opened.pages,
                ),
                capabilities=granted,
                icp=context.icp,
                brand_voice=context.brand_voice,
                context_versions=context.context_versions,
                limits=ResearchLimits(
                    pages=budget.pages, searches=budget.searches
                ),
            ),
        )

    async def _execute_digest(
        self,
        run_id: str,
        playbook: Playbook,
        request: StartRunRequest,
        model: BaseModelBackend,
        context: RunContext,
        digest: PipelineDigest,
    ) -> None:
        """The Analyst writes the summary of figures computed in
        _digest_figures; no tools, no research (ADR 0010)."""
        runner = CamelRunner(
            lambda _spec: model, tools=[], max_iteration=gtm_max_iterations()
        )
        await self._guarded(
            run_id,
            gtm_run_timeout_seconds(is_local_model(request.model)),
            lambda: run_digest(
                playbook,
                digest,
                runner,
                policy=request.send_policy or SendPolicy(),
                now=datetime.now(UTC),
                run_id=run_id,
                context_versions=context.context_versions,
            ),
        )

    async def _guarded(
        self,
        run_id: str,
        limit: int,
        run: Callable[[], Awaitable[PlaybookRun]],
    ) -> None:
        """Run ``run`` under the run timeout and store how it ended; a run
        never stays "running" after an error."""
        deadline = asyncio.timeout(limit)
        try:
            async with deadline:
                result = await run()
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
        run_ids: list[str] | None = None,
    ):
        return self.store.list_review_views(
            status,
            space_id=space_id,
            include_no_space=include_no_space,
            run_ids=run_ids,
        )

    # -- Spaces --------------------------------------------------------
    def space_settings(self, space_id: str) -> SpaceSettingsRecord:
        return self.store.get_space_settings(space_id)

    def save_space_settings(
        self, space_id: str, settings: SpaceSettings
    ) -> tuple[SpaceSettingsRecord, int]:
        """Save, and check the Space's pending drafts again (see GtmStore)."""
        return self.store.save_space_settings(space_id, settings)

    def move_runs(
        self,
        space_id: str,
        run_ids: list[str],
        *,
        domains: list[str] | None = None,
        all_accounts: bool = False,
    ) -> tuple[int, int]:
        return self.store.move_runs(
            space_id, run_ids, domains=domains, all_accounts=all_accounts
        )

    def space_usage(self, space_id: str) -> SpaceUsage:
        """Runs, drafts and accounts in the Space, counted locally."""
        return self.store.space_usage(space_id)

    def no_space_usage(self) -> SpaceUsage:
        """Runs, drafts and accounts in No Space, counted locally."""
        return self.store.no_space_usage()

    def approve(
        self, item_id: str, reviewer: str, revision: int
    ) -> ReviewItem:
        return self.store.decide(
            item_id,
            revision,
            partial(approve, reviewer=reviewer, at=datetime.now(UTC)),
        )

    def save_edit(
        self, item_id: str, editor: str, revision: int, change: EditChange
    ) -> PlaybookRun:
        """Save ``change`` as the item's edit and check it again (ADR 0006)."""
        at = datetime.now(UTC)
        return self.store.save_edit(
            item_id,
            revision,
            lambda run, contact, policy: apply_edit(
                run, change, editor, at, contact, policy
            ),
        )

    def discard_edit(self, item_id: str, revision: int) -> PlaybookRun:
        """Return the item to the model's original and check it again."""
        return self.store.save_edit(item_id, revision, discard_edit)

    def export(self, item_id: str, fmt: str) -> tuple[str, bytes]:
        """The file name and bytes for an approved battlecard or pipeline
        digest (``md``) or launch kit (``pptx``). Raises ReviewItemNotFoundError or
        ExportNotAvailableError."""
        item = self.store.get_review_item(item_id)
        if item.item.status is not ReviewStatus.APPROVED:
            raise ExportNotAvailableError("only an approved item has a file")
        result = self.store.get_run(item.run_id).result
        decided = item.item.decided_at or datetime.now(UTC)
        if result is not None and result.digest is not None:
            if fmt != "md":
                raise ExportNotAvailableError(f"this item has no {fmt} file")
            summary = current_output(result).digest or result.digest
            text = digest_markdown(
                result.digest,
                summary.summary,
                self.deals.all_digest_deals(
                    item.run_id, len(result.digest.figures)
                ),
            )
            day = result.digest.export.loaded_at.date().isoformat()
            return f"pipeline-digest-{day}.md", text.encode("utf-8")
        if result is None or result.brief is None:
            raise ExportNotAvailableError("the run has no output")
        out = current_output(result)
        edited_by = result.edit.editor if result.edit else None
        edited_at = result.edit.edited_at if result.edit else None
        if fmt == "md" and out.battlecard is not None:
            card = out.battlecard
            text = battlecard_markdown(
                card,
                result.brief,
                item.item.decided_by or "",
                decided,
                edited_by=edited_by,
                edited_at=edited_at,
            )
            name = export_name("battlecard", card.account_id, decided, "md")
            return name, text.encode("utf-8")
        if fmt == "pptx" and out.launch_kit is not None:
            kit = out.launch_kit
            name = export_name("launch-kit", kit.account_id, decided, "pptx")
            return name, launch_kit_pptx(kit, result.brief)
        raise ExportNotAvailableError(f"this item has no {fmt} file")

    def reject(
        self, item_id: str, reviewer: str, reason: str, revision: int
    ) -> ReviewItem:
        return self.store.decide(
            item_id,
            revision,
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
