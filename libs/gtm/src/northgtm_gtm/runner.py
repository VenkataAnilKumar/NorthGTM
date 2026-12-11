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

_OUTPUT_TYPES: dict[OutputKind, type[BaseModel]] = {
    OutputKind.RESEARCH_BRIEF: ResearchBrief,
    OutputKind.DRAFT: Draft,
}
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


class PlaybookRun(BaseModel):
    run_id: str
    playbook_id: str
    playbook_version: int
    status: RunStatus
    failed_step: str | None = None
    reason: str | None = None
    brief: ResearchBrief | None = None
    draft: Draft | None = None
    checks: list[CheckResult] = Field(default_factory=list)
    review_item: ReviewItem | None = Field(
        default=None,
        description="Set only on completed runs, and always pending.",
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
    if kind not in _OUTPUT_TYPES:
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
    contact: Contact,
    now: datetime,
    icp: IdealCustomerProfile | None = None,
    limits: ResearchLimits | None = None,
) -> str:
    return (
        f"{_inputs_block(playbook, inputs, step)}\n\n"
        f"{_icp_block(icp)}"
        f"{_company_facts_line(inputs)}"
        f"{_limits_line(limits)}"
        f"Use account_id exactly: {contact.account_id}\n"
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


def _company_facts_line(inputs: Mapping[str, str]) -> str:
    company = inputs.get("company_domain", "").strip() or "the company"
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


def _failed(run: PlaybookRun, step: str, reason: str, **extra: object) -> PlaybookRun:
    return run.model_copy(
        update={
            "status": RunStatus.FAILED,
            "failed_step": step,
            "reason": reason,
            **extra,
        }
    )


async def run_playbook(
    playbook: Playbook,
    inputs: Mapping[str, str],
    runner: AgentRunner,
    *,
    policy: SendPolicy,
    contact: Contact,
    now: datetime,
    run_id: str | None = None,
    verify_brief: Callable[[ResearchBrief], ResearchBrief] | None = None,
    capabilities: Collection[Capability | str] = (),
    icp: IdealCustomerProfile | None = None,
    brand_voice: BrandVoice | None = None,
    context_versions: Mapping[str, str] | None = None,
    limits: ResearchLimits | None = None,
) -> PlaybookRun:
    """Run the playbook's research and draft steps and queue the result.

    ``verify_brief`` lets the host check the research against what its tools
    really did (for example ``restrict_to_opened_sources``) before drafting.
    ``capabilities`` are what the host's runner really provides (for example
    ``web_fetch`` when it registers the fetch tool); every capability in the
    playbook's ``requires`` must be among them.

    ``icp`` and ``brand_voice`` come from the Space: the target companies are
    context for both steps, and the brand voice shapes the draft only.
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
    kinds = [_step_kind(playbook, step) for step in playbook.steps]
    if kinds != [OutputKind.RESEARCH_BRIEF, OutputKind.DRAFT]:
        raise PlaybookConfigError(
            "this runner supports a research_brief step followed by a draft step"
        )

    rid = run_id or uuid.uuid4().hex[:12]
    run = PlaybookRun(
        run_id=rid,
        playbook_id=playbook.id,
        playbook_version=playbook.version,
        status=RunStatus.COMPLETED,
    )
    research_step, draft_step = playbook.steps

    def provenance(result: RunResult) -> Provenance:
        # Provenance is system-owned: record what actually ran, not what the
        # model claimed. The agent's instructions come from this playbook
        # version, so the playbook is the prompt's version.
        return Provenance(
            agent=result.agent,
            agent_version=result.agent_version,
            context_versions={
                **(context_versions or {}),
                "playbook": f"{playbook.id}@{playbook.version}",
                "prompt": PROMPT_VERSION,
            },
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
            _research_prompt(playbook, research_step, clean, contact, now, icp, limits),
            ResearchBrief,
        )
    except EngineError as error:
        return _failed(run, research_step.id, str(error))
    brief = research.output.model_copy(update={"produced_by": provenance(research)})
    if brief.account_id != contact.account_id:
        return _failed(
            run,
            research_step.id,
            f"research is about account {brief.account_id!r}, "
            f"expected {contact.account_id!r}",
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
        if brief.account_id != contact.account_id:
            return _failed(
                run,
                research_step.id,
                "the verified research brief is about account "
                f"{brief.account_id!r}, expected {contact.account_id!r}",
            )
    run = run.model_copy(update={"brief": brief})

    draft_id = f"{rid}:draft"
    try:
        written = await runner.run(
            spec(draft_step),
            _draft_prompt(
                playbook,
                draft_step,
                clean,
                contact,
                brief,
                policy,
                draft_id,
                icp,
                brand_voice,
            ),
            Draft,
        )
    except EngineError as error:
        return _failed(run, draft_step.id, str(error))
    # The draft id and provenance are system-owned, so review items never
    # collide and the model cannot claim another origin.
    draft = written.output.model_copy(
        update={"id": draft_id, "produced_by": provenance(written)}
    )
    try:
        checks = check_draft(draft, brief, contact, policy)
    except ValueError as error:  # draft is about another account or contact
        return _failed(run, draft_step.id, str(error), draft=draft)

    item = ReviewItem(
        id=f"{rid}:review",
        action=_ACTIONS[draft.channel],
        subject_id=draft.id,
        checks=checks,
    )
    return run.model_copy(
        update={"draft": draft, "checks": checks, "review_item": item}
    )


def recheck_draft(
    run: PlaybookRun, contact: Contact, policy: SendPolicy
) -> PlaybookRun:
    """Check a completed run's draft again, against ``policy``.

    The host calls this when the send policy that applies to a pending draft
    changes. Only the checks change: the draft, the brief and any decision
    stay as they are, and a decided review item keeps the checks it was
    decided with. A run without a draft or brief is returned unchanged.
    """
    if run.draft is None or run.brief is None:
        return run
    checks = check_draft(run.draft, run.brief, contact, policy)
    item = run.review_item
    if item is not None and item.status is ReviewStatus.PENDING:
        item = item.model_copy(update={"checks": checks})
    return run.model_copy(update={"checks": checks, "review_item": item})
