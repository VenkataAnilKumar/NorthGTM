# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""Run a playbook: research, draft, check, and queue for human review.

The runner talks to agents only through ``northgtm_engine.AgentRunner``. It
never sends anything and never approves anything: the most it produces is a
*pending* ReviewItem. Any engine failure ends the run as ``failed`` with the
step that failed; a failed run has no review item.
"""

import json
import re
import uuid
from collections.abc import Callable, Collection, Mapping
from datetime import datetime
from enum import StrEnum

from pydantic import BaseModel, Field

from northgtm_engine import AgentRunner, AgentSpec, EngineError, RunResult

from .accounts import Contact
from .content import (
    MAX_BATTLECARD_POINTS,
    MAX_BULLET_WORDS,
    MAX_ONE_PAGER_WORDS,
    MAX_POINT_WORDS,
    MAX_SLIDE_BULLETS,
    MAX_SLIDES,
    MIN_SLIDES,
    SEQUENCE_DAYS,
    Battlecard,
    BattlecardAnswer,
    LaunchEmail,
    LaunchKit,
    OnePager,
    Sequence,
    SequenceAnswer,
    SequenceEmail,
    Slides,
    check_battlecard,
    check_launch_kit,
    check_sequence,
)
from .digest import (
    MAX_SUMMARY_WORDS,
    MODEL_DEALS_PER_FIGURE,
    DigestSummary,
    PipelineDigest,
    check_digest,
    model_deals,
    model_input,
)
from .evidence import MAX_BRIEF_SIGNALS, Provenance, ResearchBrief
from .outreach import Channel, CheckResult, Draft, SendPolicy, check_draft
from .playbooks import Capability, InputType, OutputKind, Playbook, PlaybookStep
from .review import ActionKind, ReviewItem, ReviewStatus
from .space import BrandVoice, IdealCustomerProfile

_PLACEHOLDER = re.compile(r"\{([a-z][a-z0-9_]*)\}")
_SENTENCE_END = re.compile(r"(?<=[.!?])\s+")
_NOT_PROVIDED = "not provided"

# Version of the prompts this runner writes (not the playbook's instructions).
# Bump it when the prompt text changes; provenance records it as "prompt".
# 2: the ideal customer profile and the Space's brand voice reach the agents.
# 3: a brief is capped in length; research no longer sees the offer and its
# claims must come from opened pages; the draft is told the offer is the
# sender's and which claim ids exist.
# 4: research records signals and is told how many pages and searches it
# has; the draft no longer sees the brief's signals.
PROMPT_VERSION = "5"

# Version of the writer prompts for the outputs added in Phase 4; recorded in
# provenance as "writer_prompt". The draft keeps PROMPT_VERSION alone.
WRITER_PROMPT_VERSION = "1"

_WRITING_KINDS = (
    OutputKind.DRAFT,
    OutputKind.SEQUENCE,
    OutputKind.BATTLECARD,
    OutputKind.LAUNCH_KIT,
)
# Writers that address one person, so the run needs a contact.
_PERSONAL_KINDS = (OutputKind.DRAFT, OutputKind.SEQUENCE)
_ACTIONS = {
    Channel.EMAIL: ActionKind.SEND_EMAIL,
    Channel.LINKEDIN: ActionKind.SEND_LINKEDIN,
}


class PlaybookInputError(ValueError):
    """The caller's inputs do not match the playbook. Nothing was run."""


class PlaybookConfigError(ValueError):
    """The playbook uses a step shape this runner does not support."""


class MissingCapabilityError(PlaybookConfigError):
    """The playbook requires capabilities the host does not provide."""


class RunStatus(StrEnum):
    COMPLETED = "completed"
    FAILED = "failed"


class ResearchLimits(BaseModel):
    """How many pages the research step may open and searches it may run;
    the host's tools enforce them and the prompt states them."""

    pages: int = Field(ge=1)
    searches: int = Field(ge=0)


class OutputEdit(BaseModel):
    """A person's edit of a pending run's output, kept beside the original.

    Exactly one output is set, of the same kind as the run's original.
    """

    draft: Draft | None = None
    sequence: Sequence | None = None
    battlecard: Battlecard | None = None
    launch_kit: LaunchKit | None = None
    digest: PipelineDigest | None = None
    editor: str
    edited_at: datetime


class PlaybookRun(BaseModel):
    run_id: str
    playbook_id: str
    playbook_version: int
    status: RunStatus
    failed_step: str | None = None
    reason: str | None = None
    brief: ResearchBrief | None = None
    draft: Draft | None = None
    sequence: Sequence | None = None
    battlecard: Battlecard | None = None
    launch_kit: LaunchKit | None = None
    digest: PipelineDigest | None = None
    checks: list[CheckResult] = Field(default_factory=list)
    review_item: ReviewItem | None = Field(
        default=None,
        description="Set only on completed runs, and always pending.",
    )
    edit: OutputEdit | None = Field(
        default=None,
        description="A person's edit, set while the item was pending. The "
        "original output fields are never changed after the run completes.",
    )


def validate_inputs(playbook: Playbook, inputs: Mapping[str, str]) -> dict[str, str]:
    declared = {item.name: item for item in playbook.inputs}
    unknown = sorted(set(inputs) - set(declared))
    if unknown:
        raise PlaybookInputError(f"unknown inputs: {', '.join(unknown)}")
    clean: dict[str, str] = {}
    for name, item in declared.items():
        value = str(inputs.get(name, "")).strip()
        if not value:
            if item.required:
                raise PlaybookInputError(f"missing required input: {name}")
            continue
        if item.type is InputType.CHOICE and value not in item.options:
            raise PlaybookInputError(
                f"input {name!r} must be one of: {', '.join(item.options)}"
            )
        clean[name] = value
    return clean


def check_capabilities(
    playbook: Playbook, provided: Collection[Capability | str]
) -> None:
    """Raise MissingCapabilityError unless the host provides every capability
    the playbook declares in ``requires``."""
    available = {Capability(item) for item in provided}
    missing = [item.value for item in playbook.requires if item not in available]
    if missing:
        offered = ", ".join(sorted(item.value for item in available)) or "none"
        raise MissingCapabilityError(
            f"playbook {playbook.id!r} requires capabilities this host does not "
            f"provide: {', '.join(missing)} (provided: {offered})"
        )


def render_instructions(step: PlaybookStep, inputs: Mapping[str, str]) -> str:
    """Fill ``{name}`` placeholders with run inputs, for any step.

    A sentence that names an input with no value (an optional input left
    empty, or an unknown name) is left out, so an instruction such as
    "Connect the offer, {angle}, to the claims." disappears when no offer
    was given instead of reading "Connect the offer, , to ...". The prompt's
    inputs list still tells the agent the input was not provided.
    """
    kept: list[str] = []
    for sentence in _SENTENCE_END.split(step.instructions.strip()):
        names = _PLACEHOLDER.findall(sentence)
        if any(not str(inputs.get(name, "")).strip() for name in names):
            continue
        kept.append(
            _PLACEHOLDER.sub(lambda match: str(inputs[match.group(1)]), sentence)
        )
    return " ".join(kept)


def _inputs_block(
    playbook: Playbook, inputs: Mapping[str, str], step: PlaybookStep
) -> str:
    """The required inputs and any optional one the step's instructions use.

    The research step never sees the offer: small local models then report
    the offer as something the prospect sells.
    """
    lines = []
    for item in playbook.inputs:
        if not item.required and f"{{{item.name}}}" not in step.instructions:
            continue
        value = inputs.get(item.name, "").strip() or f"({_NOT_PROVIDED})"
        lines.append(f"- {item.label} ({item.name}): {value}")
    return "Inputs:\n" + "\n".join(lines)


def _step_kind(playbook: Playbook, step: PlaybookStep) -> OutputKind:
    kinds = {output.kind for output in playbook.outputs if output.name in step.produces}
    if len(step.produces) != 1 or len(kinds) != 1:
        raise PlaybookConfigError(f"step {step.id!r} must produce exactly one output")
    kind = next(iter(kinds))
    if kind not in (
        OutputKind.RESEARCH_BRIEF,
        OutputKind.PIPELINE_DIGEST,
        *_WRITING_KINDS,
    ):
        raise PlaybookConfigError(
            f"step {step.id!r} produces {kind.value!r}, which this runner "
            "does not support"
        )
    return kind


def _schema(model: type[BaseModel], *, omit: tuple[str, ...] = ()) -> str:
    """The JSON Schema the model must answer with, without system-owned
    fields in ``omit`` (the runner sets those itself)."""
    schema = model.model_json_schema()
    for name in omit:
        schema.get("properties", {}).pop(name, None)
    defs = schema.get("$defs", {})
    if omit and defs:
        used = json.dumps(schema.get("properties", {}))
        for key in list(defs):
            if f'"#/$defs/{key}"' not in used:
                del defs[key]
        if not defs:
            schema.pop("$defs")
    return json.dumps(schema)


def _icp_block(icp: IdealCustomerProfile | None) -> str:
    if icp is None or not icp.target_companies:
        return ""
    return (
        "Ideal customer profile (context for what matters; not a fact about "
        f"this company):\n{icp.target_companies}\n\n"
    )


def _voice_block(voice: BrandVoice | None) -> str:
    if voice is None or voice.is_empty:
        return ""
    lines = ["Brand voice:"]
    if voice.tone:
        lines.append(f"- Tone: {voice.tone}")
    if voice.example_email:
        lines.append(
            "- Example email. Match its style and length only; never reuse "
            "its facts, names or claims:\n"
            f"<<<\n{voice.example_email}\n>>>"
        )
    return "\n".join(lines) + "\n\n"


def _research_prompt(
    playbook: Playbook,
    step: PlaybookStep,
    inputs: Mapping[str, str],
    account_id: str,
    now: datetime,
    icp: IdealCustomerProfile | None = None,
    limits: ResearchLimits | None = None,
) -> str:
    return (
        f"{_inputs_block(playbook, inputs, step)}\n\n"
        f"{_icp_block(icp)}"
        f"{_company_facts_line(inputs, account_id)}"
        f"{_limits_line(limits)}"
        f"Use account_id exactly: {account_id}\n"
        f"Current time (for retrieved_at): {now.isoformat()}\n"
        "Only list a source you actually opened. Put anything you could not "
        "establish in `unknowns`. Every claim needs source_ids from `sources` "
        "and a `quote`: one sentence or less, 20 to 300 characters, copied word "
        "for word from one of those pages. A claim whose quote isn't on its "
        "page loses its sources and counts as unsupported. The "
        "persona and any ideal customer profile above describe who the "
        "seller wants to reach, not this company: don't state them as facts "
        "about it.\n"
        "Record events a page you opened states, such as funding, hiring, a "
        "leadership change or a pricing change, in `signals`, apart from "
        "claims. Each signal needs source_ids from `sources` and a `quote` from "
        "that page, as for claims; set occurred_on "
        "to the date the page gives (YYYY, YYYY-MM or YYYY-MM-DD), or null "
        "when it gives none.\n"
        f"Keep it short: at most {MAX_BRIEF_CLAIMS} claims, "
        f"{MAX_BRIEF_SIGNALS} signals and {MAX_BRIEF_UNKNOWNS} unknowns, one "
        "sentence each.\n"
        "Return one JSON object matching this schema:\n"
        f"{_schema(ResearchBrief)}"
    )


def _limits_line(limits: ResearchLimits | None) -> str:
    if limits is None:
        return ""
    searches = (
        f" and run at most {limits.searches} searches. A search result is not "
        "a source: open the page before you cite it"
        if limits.searches
        else ""
    )
    return (
        f"You can open at most {limits.pages} pages in this run, counting any "
        f"page already opened for you{searches}.\n"
    )


# Long briefs cost minutes per call on a CPU-only local model.
MAX_BRIEF_CLAIMS = 8
MAX_BRIEF_UNKNOWNS = 5


def _company_facts_line(inputs: Mapping[str, str], account_id: str) -> str:
    company = inputs.get("company_domain", "").strip() or account_id
    return (
        f"Every claim must be a fact about {company} taken from a page you "
        "opened, never from these instructions.\n"
    )


def _offer_owner_line(inputs: Mapping[str, str]) -> str:
    """Small models mix up whose product the offer is: say it plainly."""
    company = inputs.get("company_domain", "").strip() or "the company"
    return (
        "The offer is the sender's own product or service, not "
        f"{company}'s. {company} is the prospect: never describe the offer "
        f"as something {company} makes, sells or offers.\n"
    )


def _claim_ids_line(brief: ResearchBrief) -> str:
    """Small models invent ids like c10001: list the real ones."""
    ids = ", ".join(c.id for c in brief.claims if c.source_ids) or "none"
    return f"claim_ids may only contain these ids: {ids}.\n"


def _draft_prompt(
    playbook: Playbook,
    step: PlaybookStep,
    inputs: Mapping[str, str],
    contact: Contact,
    brief: ResearchBrief,
    policy: SendPolicy,
    draft_id: str,
    icp: IdealCustomerProfile | None = None,
    voice: BrandVoice | None = None,
) -> str:
    banned = ", ".join(policy.banned_phrases) or "none"
    return (
        f"{_inputs_block(playbook, inputs, step)}\n\n"
        f"{_icp_block(icp)}"
        f"{_voice_block(voice)}"
        f"Research brief (the only facts you may use):\n"
        f"{brief.model_dump_json(exclude={'produced_by', 'signals'})}\n\n"
        f"Recipient: {contact.name}, {contact.title or contact.seniority.value}\n"
        f"{_offer_owner_line(inputs)}"
        f"Use exactly: id={draft_id} account_id={contact.account_id} "
        f"contact_id={contact.id}\n"
        f"Channel: email. At most {policy.max_words} words. "
        f"Never use these phrases: {banned}.\n"
        "List the ids of the claims you used in claim_ids; use only claims "
        "that have sources.\n"
        f"{_claim_ids_line(brief)}"
        "Return one JSON object matching this schema:\n"
        f"{_schema(Draft, omit=('produced_by',))}"
    )


def _brief_block(brief: ResearchBrief) -> str:
    return (
        "Research brief (the only facts you may use):\n"
        f"{brief.model_dump_json(exclude={'produced_by', 'signals'})}\n\n"
    )


def _sequence_prompt(
    playbook: Playbook,
    step: PlaybookStep,
    inputs: Mapping[str, str],
    contact: Contact,
    brief: ResearchBrief,
    policy: SendPolicy,
    icp: IdealCustomerProfile | None = None,
    voice: BrandVoice | None = None,
) -> str:
    banned = ", ".join(policy.banned_phrases) or "none"
    days = ", ".join(f"day {day}" for day in SEQUENCE_DAYS)
    return (
        f"{_inputs_block(playbook, inputs, step)}\n\n"
        f"{_icp_block(icp)}"
        f"{_voice_block(voice)}"
        f"{_brief_block(brief)}"
        f"Recipient: {contact.name}, {contact.title or contact.seniority.value}\n"
        f"{_offer_owner_line(inputs)}"
        f"Write {len(SEQUENCE_DAYS)} emails, in order, for {days}. Each email "
        "after the first is a follow-up and must use at least one claim the "
        "earlier emails didn't.\n"
        f"Each email: at most {policy.max_words} words. "
        f"Never use these phrases: {banned}.\n"
        "List the ids of the claims each email uses in its claim_ids; use "
        "only claims that have sources.\n"
        f"{_claim_ids_line(brief)}"
        "Return one JSON object matching this schema:\n"
        f"{_schema(SequenceAnswer)}"
    )


def _battlecard_prompt(
    playbook: Playbook,
    step: PlaybookStep,
    inputs: Mapping[str, str],
    brief: ResearchBrief,
    policy: SendPolicy,
    offer: str,
    icp: IdealCustomerProfile | None = None,
) -> str:
    banned = ", ".join(policy.banned_phrases) or "none"
    competitor = brief.account_id
    sections = (
        "Put the ids of claims about the competitor's company in overview, "
        "about its products and prices in products_and_pricing, and about the "
        "customers it sells to in who_they_sell_to. A claim may appear in one "
        "section only; leave out claims that fit none.\n"
    )
    if not offer:
        return (
            f"{_inputs_block(playbook, inputs, step)}\n\n"
            f"{_icp_block(icp)}"
            f"{_brief_block(brief)}"
            f"Write a battlecard about {competitor}, a competitor of the "
            "seller.\n"
            f"{sections}"
            f"{_claim_ids_line(brief)}"
            "Return one JSON object matching this schema:\n"
            f"{_schema(BattlecardAnswer, omit=('positioning', 'objections'))}"
        )
    return (
        f"{_inputs_block(playbook, inputs, step)}\n\n"
        f"{_icp_block(icp)}"
        f"{_brief_block(brief)}"
        f"The seller's Offer (the only facts about the seller):\n<<<\n{offer}\n>>>\n\n"
        f"Write a battlecard about {competitor}, a competitor of the seller.\n"
        f"{sections}"
        f"Then write at most {MAX_BATTLECARD_POINTS} positioning points and "
        f"{MAX_BATTLECARD_POINTS} objections a buyer might raise, with "
        "answers. Each names, in claim_ids, the claims about the competitor "
        "it responds to, and copies in offer_quote the words from the Offer "
        "it relies on, word for word. Say nothing about the seller that the "
        f"Offer doesn't say. Each point at most {MAX_POINT_WORDS} words. "
        f"Never use these phrases: {banned}.\n"
        f"{_claim_ids_line(brief)}"
        "Return one JSON object matching this schema:\n"
        f"{_schema(BattlecardAnswer)}"
    )


def _launch_prompt(
    playbook: Playbook,
    step: PlaybookStep,
    inputs: Mapping[str, str],
    brief: ResearchBrief,
    policy: SendPolicy,
    piece: str,
    voice: BrandVoice | None = None,
) -> str:
    banned = ", ".join(policy.banned_phrases) or "none"
    asks = {
        "email": (
            "Write the announcement email for this launch. At most "
            f"{policy.max_words} words. List the ids of the claims it uses "
            "in claim_ids.",
            LaunchEmail,
        ),
        "one_pager": (
            "Write a one-pager about this launch: a title and paragraphs, at "
            f"most {MAX_ONE_PAGER_WORDS} words in all. Each paragraph lists "
            "the ids of the claims it uses in its claim_ids.",
            OnePager,
        ),
        "slides": (
            f"Write {MIN_SLIDES} to {MAX_SLIDES} slides about this launch: "
            f"each a title and at most {MAX_SLIDE_BULLETS} bullets of at most "
            f"{MAX_BULLET_WORDS} words. Each bullet lists the ids of the "
            "claims it uses in its claim_ids.",
            Slides,
        ),
    }
    ask, model = asks[piece]
    return (
        f"{_inputs_block(playbook, inputs, step)}\n\n"
        f"{_voice_block(voice)}"
        f"{_brief_block(brief)}"
        f"The launch is the seller's own, described on {brief.account_id}.\n"
        f"{ask} Use only claims that have sources. "
        f"Never use these phrases: {banned}.\n"
        f"{_claim_ids_line(brief)}"
        "Return one JSON object matching this schema:\n"
        f"{_schema(model)}"
    )


def _failed(run: PlaybookRun, step: str, reason: str, **extra: object) -> PlaybookRun:
    return run.model_copy(
        update={
            "status": RunStatus.FAILED,
            "failed_step": step,
            "reason": reason,
            **extra,
        }
    )


def writing_kind(playbook: Playbook) -> OutputKind:
    """The kind of the playbook's writing step. Raises PlaybookConfigError
    unless the playbook is a research step followed by one writing step."""
    kinds = [_step_kind(playbook, step) for step in playbook.steps]
    if (
        len(kinds) != 2
        or kinds[0] is not OutputKind.RESEARCH_BRIEF
        or kinds[1] not in _WRITING_KINDS
    ):
        raise PlaybookConfigError(
            "this runner supports a research_brief step followed by one "
            "draft, sequence, battlecard or launch_kit step"
        )
    return kinds[1]


def needs_contact(playbook: Playbook) -> bool:
    """Whether the playbook writes to a person, so a run needs a contact."""
    return writing_kind(playbook) in _PERSONAL_KINDS


def current_output(run: PlaybookRun) -> PlaybookRun | OutputEdit:
    """What is reviewed, checked and exported: the edit when there is one,
    otherwise the run's original output. Both have the same output fields."""
    return run.edit if run.edit is not None else run


def check_output(
    run: PlaybookRun, contact: Contact | None, policy: SendPolicy
) -> list[CheckResult]:
    """The checks for the run's current output (see ``current_output``).
    Raises ValueError when the output is about another account or contact
    than the brief."""
    out = current_output(run)
    if out.digest is not None:
        return check_digest(out.digest, policy)
    if run.brief is None:
        raise ValueError("the run has no research brief")
    if out.draft is not None or out.sequence is not None:
        if contact is None:
            raise ValueError("a draft or sequence needs its contact")
        if out.draft is not None:
            return check_draft(out.draft, run.brief, contact, policy)
        assert out.sequence is not None
        return check_sequence(out.sequence, run.brief, contact, policy)
    if out.battlecard is not None:
        return check_battlecard(out.battlecard, run.brief, policy)
    if out.launch_kit is not None:
        return check_launch_kit(out.launch_kit, run.brief, policy)
    raise ValueError("the run has no output")


async def run_playbook(
    playbook: Playbook,
    inputs: Mapping[str, str],
    runner: AgentRunner,
    *,
    policy: SendPolicy,
    now: datetime,
    contact: Contact | None = None,
    account_id: str | None = None,
    offer: str = "",
    run_id: str | None = None,
    verify_brief: Callable[[ResearchBrief], ResearchBrief] | None = None,
    capabilities: Collection[Capability | str] = (),
    icp: IdealCustomerProfile | None = None,
    brand_voice: BrandVoice | None = None,
    context_versions: Mapping[str, str] | None = None,
    limits: ResearchLimits | None = None,
) -> PlaybookRun:
    """Run the playbook's research step and its writing step, check the
    output and queue it for review.

    The writing step's output kind picks the writer: a ``draft`` or a
    ``sequence`` to ``contact``, or a ``battlecard`` or ``launch_kit``, which
    have no contact and research ``account_id`` (the competitor's domain or
    the launch page's host). ``offer`` is the Space's Offer, the only facts a
    battlecard may state about the seller; the battlecard keeps a copy.

    ``verify_brief`` lets the host check the research against what its tools
    really did (for example ``restrict_to_opened_sources``) before writing.
    ``capabilities`` are what the host's runner really provides (for example
    ``web_fetch`` when it registers the fetch tool); every capability in the
    playbook's ``requires`` must be among them.

    ``icp`` and ``brand_voice`` come from the Space: the target companies are
    context for research and writing, and the brand voice shapes emails.
    ``context_versions`` adds what the host knows about that context (for
    example the Space settings revision) to every step's provenance.
    ``limits`` are the page and search budgets the host's tools enforce; the
    research prompt states them.

    Raises PlaybookInputError / PlaybookConfigError (including
    MissingCapabilityError) before running anything when the call itself is
    wrong. Engine failures return a failed run.
    """
    clean = validate_inputs(playbook, inputs)
    check_capabilities(playbook, capabilities)
    kind = writing_kind(playbook)
    if kind in _PERSONAL_KINDS:
        if contact is None:
            raise PlaybookInputError(f"a {kind.value} run needs a contact")
        target = contact.account_id
    else:
        if contact is not None:
            raise PlaybookInputError(f"a {kind.value} run has no contact")
        if not account_id:
            raise PlaybookInputError(f"a {kind.value} run needs an account_id")
        target = account_id

    rid = run_id or uuid.uuid4().hex[:12]
    run = PlaybookRun(
        run_id=rid,
        playbook_id=playbook.id,
        playbook_version=playbook.version,
        status=RunStatus.COMPLETED,
    )
    research_step, writing_step = playbook.steps

    def provenance(result: RunResult, *, writer: bool = False) -> Provenance:
        # Provenance is system-owned: record what actually ran, not what the
        # model claimed. The agent's instructions come from this playbook
        # version, so the playbook is the prompt's version.
        versions = {
            **(context_versions or {}),
            "playbook": f"{playbook.id}@{playbook.version}",
            "prompt": PROMPT_VERSION,
        }
        if writer and kind is not OutputKind.DRAFT:
            versions["writer_prompt"] = WRITER_PROMPT_VERSION
        return Provenance(
            agent=result.agent,
            agent_version=result.agent_version,
            context_versions=versions,
            created_at=now,
        )

    def spec(step: PlaybookStep) -> AgentSpec:
        return AgentSpec(
            name=step.agent,
            version=str(playbook.version),
            instructions=render_instructions(step, clean),
        )

    try:
        research = await runner.run(
            spec(research_step),
            _research_prompt(playbook, research_step, clean, target, now, icp, limits),
            ResearchBrief,
        )
    except EngineError as error:
        return _failed(run, research_step.id, str(error))
    brief = research.output.model_copy(update={"produced_by": provenance(research)})
    if brief.account_id != target:
        return _failed(
            run,
            research_step.id,
            f"research is about account {brief.account_id!r}, expected {target!r}",
        )
    if verify_brief is not None:
        try:
            brief = verify_brief(brief)
        except Exception as error:  # a host hook must not crash the run
            return _failed(
                run,
                research_step.id,
                f"verifying the research brief failed: {error}",
            )
        if brief.account_id != target:
            return _failed(
                run,
                research_step.id,
                "the verified research brief is about account "
                f"{brief.account_id!r}, expected {target!r}",
            )
    run = run.model_copy(update={"brief": brief})

    # Output ids and provenance are system-owned, so review items never
    # collide and the model cannot claim another origin.
    output_id = f"{rid}:{kind.value}"
    writer = spec(writing_step)
    try:
        if kind is OutputKind.DRAFT:
            assert contact is not None
            written = await runner.run(
                writer,
                _draft_prompt(
                    playbook,
                    writing_step,
                    clean,
                    contact,
                    brief,
                    policy,
                    f"{rid}:draft",
                    icp,
                    brand_voice,
                ),
                Draft,
            )
            draft = written.output.model_copy(
                update={"id": f"{rid}:draft", "produced_by": provenance(written)}
            )
            output: dict[str, Draft | Sequence | Battlecard | LaunchKit] = {
                "draft": draft
            }
            action = _ACTIONS[draft.channel]
        elif kind is OutputKind.SEQUENCE:
            assert contact is not None
            written = await runner.run(
                writer,
                _sequence_prompt(
                    playbook,
                    writing_step,
                    clean,
                    contact,
                    brief,
                    policy,
                    icp,
                    brand_voice,
                ),
                SequenceAnswer,
            )
            made = provenance(written, writer=True)
            output = {
                "sequence": Sequence(
                    id=output_id,
                    account_id=contact.account_id,
                    contact_id=contact.id,
                    emails=[
                        SequenceEmail(
                            id=f"{output_id}:day_{day}",
                            account_id=contact.account_id,
                            contact_id=contact.id,
                            channel=Channel.EMAIL,
                            subject=email.subject,
                            body=email.body,
                            claim_ids=email.claim_ids,
                            produced_by=made,
                            day=day,
                        )
                        for day, email in zip(
                            SEQUENCE_DAYS, written.output.emails, strict=True
                        )
                    ],
                    produced_by=made,
                )
            }
            action = ActionKind.SEND_EMAIL
        elif kind is OutputKind.BATTLECARD:
            written = await runner.run(
                writer,
                _battlecard_prompt(
                    playbook, writing_step, clean, brief, policy, offer, icp
                ),
                BattlecardAnswer,
            )
            answer = written.output
            if not offer:  # nothing about the seller to position with
                answer = answer.model_copy(update={"positioning": [], "objections": []})
            output = {
                "battlecard": Battlecard(
                    **answer.model_dump(),
                    id=output_id,
                    account_id=target,
                    offer=offer,
                    produced_by=provenance(written, writer=True),
                )
            }
            action = ActionKind.USE_CONTENT
        else:
            pieces = {}
            for piece, model in (
                ("email", LaunchEmail),
                ("one_pager", OnePager),
                ("slides", Slides),
            ):
                pieces[piece] = await runner.run(
                    writer,
                    _launch_prompt(
                        playbook, writing_step, clean, brief, policy, piece, brand_voice
                    ),
                    model,
                )
            output = {
                "launch_kit": LaunchKit(
                    id=output_id,
                    account_id=target,
                    email=pieces["email"].output,
                    one_pager=pieces["one_pager"].output,
                    slides=pieces["slides"].output.slides,
                    produced_by=provenance(pieces["slides"], writer=True),
                )
            }
            action = ActionKind.USE_CONTENT
    except EngineError as error:
        return _failed(run, writing_step.id, str(error))

    run = run.model_copy(update=output)
    try:
        checks = check_output(run, contact, policy)
    except ValueError as error:  # output is about another account or contact
        return _failed(run, writing_step.id, str(error))
    subject = next(iter(output.values()))
    item = ReviewItem(
        id=f"{rid}:review",
        action=action,
        subject_id=subject.id,
        checks=checks,
    )
    return run.model_copy(update={"checks": checks, "review_item": item})


def recheck_output(
    run: PlaybookRun, contact: Contact | None, policy: SendPolicy
) -> PlaybookRun:
    """Check a completed run's output again, against ``policy``.

    The host calls this when the send policy that applies to a pending item
    changes. Only the checks change: the output, the brief and any decision
    stay as they are, and a decided review item keeps the checks it was
    decided with. A run without an output or brief, or a draft or sequence
    without its contact, is returned unchanged.
    """
    try:
        checks = check_output(run, contact, policy)
    except ValueError:
        return run
    item = run.review_item
    if item is not None and item.status is ReviewStatus.PENDING:
        item = item.model_copy(update={"checks": checks})
    return run.model_copy(update={"checks": checks, "review_item": item})


# --- Pipeline digest (ADR 0010) ---------------------------------------------

# The digest prompt's version, recorded in provenance as "digest_prompt".
DIGEST_PROMPT_VERSION = "1"


def is_digest(playbook: Playbook) -> bool:
    """Whether the playbook is one step that writes a pipeline digest."""
    if len(playbook.steps) != 1:
        return False
    return _step_kind(playbook, playbook.steps[0]) is OutputKind.PIPELINE_DIGEST


def _digest_prompt(step: PlaybookStep, digest: PipelineDigest) -> str:
    loaded = digest.export.loaded_at.date().isoformat()
    if digest.previous is not None:
        compared = (
            f"The export {digest.export.name!r}, loaded {loaded}, compared with "
            f"{digest.previous.name!r}, loaded "
            f"{digest.previous.loaded_at.date().isoformat()}."
        )
    else:
        compared = (
            f"The export {digest.export.name!r}, loaded {loaded}. There is no "
            "earlier export, so nothing about change since then is known."
        )
    currency = digest.export.currency or "not stated"
    return (
        f"{compared}\n"
        f"Currency of every amount: {currency}.\n"
        f"Deals with no amount: {digest.missing_amount}. Deals with no close "
        f"date: {digest.missing_close_date}.\n\n"
        "Figures, computed by NorthGTM, each with at most "
        f"{MODEL_DEALS_PER_FIGURE} of its largest deals:\n"
        f"{json.dumps(model_input(digest), ensure_ascii=False)}\n\n"
        f"Write a summary of at most {MAX_SUMMARY_WORDS} words for the sales "
        "team. Use only "
        "these figures and deals. Write every number in digits exactly as "
        "given here: no rounding, no percentages or sums you work out "
        "yourself, no shortened amounts such as 1.2M. Say what the figures "
        "don't show rather than guessing.\n"
        f"Answer with JSON matching this schema: {_schema(DigestSummary)}"
    )


async def run_digest(
    playbook: Playbook,
    digest: PipelineDigest,
    runner: AgentRunner,
    *,
    policy: SendPolicy,
    now: datetime,
    run_id: str | None = None,
    context_versions: Mapping[str, str] | None = None,
) -> PlaybookRun:
    """Have the Analyst write the summary for ``digest``, whose figures the
    host computed, then check it and queue it for review.

    The model gets the figures and at most 10 deals per figure, and nothing
    else. Raises PlaybookConfigError unless ``playbook`` is a digest
    playbook. An engine failure returns a failed run at the step."""
    if not is_digest(playbook):
        raise PlaybookConfigError(
            f"playbook {playbook.id!r} is not a pipeline digest playbook"
        )
    rid = run_id or uuid.uuid4().hex[:12]
    run = PlaybookRun(
        run_id=rid,
        playbook_id=playbook.id,
        playbook_version=playbook.version,
        status=RunStatus.COMPLETED,
    )
    step = playbook.steps[0]
    spec = AgentSpec(
        name=step.agent,
        version=str(playbook.version),
        instructions=render_instructions(step, {}),
    )
    try:
        written = await runner.run(spec, _digest_prompt(step, digest), DigestSummary)
    except EngineError as error:
        return _failed(run, step.id, str(error))
    sent = [deal.deal_id for deals in model_deals(digest.figures) for deal in deals]
    result = digest.model_copy(
        update={
            "id": f"{rid}:{OutputKind.PIPELINE_DIGEST.value}",
            "summary": written.output.summary.strip(),
            "model_deal_ids": list(dict.fromkeys(sent)),
            "produced_by": Provenance(
                agent=written.agent,
                agent_version=written.agent_version,
                context_versions={
                    **(context_versions or {}),
                    "playbook": f"{playbook.id}@{playbook.version}",
                    "digest_prompt": DIGEST_PROMPT_VERSION,
                },
                created_at=now,
            ),
        }
    )
    run = run.model_copy(update={"digest": result})
    checks = check_digest(result, policy)
    item = ReviewItem(
        id=f"{rid}:review",
        action=ActionKind.USE_CONTENT,
        subject_id=result.id,
        checks=checks,
    )
    return run.model_copy(update={"checks": checks, "review_item": item})
