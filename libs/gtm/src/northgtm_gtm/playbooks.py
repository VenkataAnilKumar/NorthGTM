# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""Playbooks: versioned, declarative GTM workflows stored in content/playbooks.

A playbook declares its inputs, the agent steps that run, the outputs it
produces and the capabilities it needs. It cannot opt out of human review:
the only send policy is human approval.
"""

import re
from enum import StrEnum
from pathlib import Path
from typing import Literal

import yaml
from pydantic import BaseModel, ConfigDict, Field, ValidationError, model_validator

_PLACEHOLDER = re.compile(r"\{([a-z][a-z0-9_]*)\}")


class InputType(StrEnum):
    TEXT = "text"
    NUMBER = "number"
    CHOICE = "choice"
    LIST = "list"
    EXPORT = "export"


class PlaybookInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(pattern=r"^[a-z][a-z0-9_]*$")
    label: str
    type: InputType
    required: bool = True
    options: list[str] = Field(default_factory=list)

    @model_validator(mode="after")
    def _choices_have_options(self) -> "PlaybookInput":
        if self.type is InputType.CHOICE and not self.options:
            raise ValueError(f"choice input {self.name!r} needs options")
        return self


class OutputKind(StrEnum):
    ACCOUNTS = "accounts"
    RESEARCH_BRIEF = "research_brief"
    DRAFT = "draft"
    REPORT = "report"
    SEQUENCE = "sequence"
    BATTLECARD = "battlecard"
    LAUNCH_KIT = "launch_kit"
    PIPELINE_DIGEST = "pipeline_digest"


class PlaybookOutput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str
    kind: OutputKind


class Capability(StrEnum):
    """What a host provides to a playbook run.

    ``web_fetch`` is reading a public web page by URL with a GET request.
    ``search`` is a web search whose results are not sources. ``browser``
    opens a page in a headless browser that runs its scripts.
    """

    WEB_FETCH = "web_fetch"
    BROWSER = "browser"
    SEARCH = "search"
    TERMINAL = "terminal"
    FILES = "files"
    CRM = "crm"


class PlaybookStep(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str = Field(pattern=r"^[a-z][a-z0-9_]*$")
    agent: str
    instructions: str = Field(min_length=1)
    produces: list[str] = Field(default_factory=list)


class Playbook(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str = Field(pattern=r"^[a-z][a-z0-9-]*$")
    name: str
    description: str
    version: int = Field(ge=1)
    inputs: list[PlaybookInput] = Field(default_factory=list)
    steps: list[PlaybookStep] = Field(min_length=1)
    outputs: list[PlaybookOutput] = Field(min_length=1)
    requires: list[Capability] = Field(
        default_factory=list,
        description="Capabilities the run needs; without one it is refused.",
    )
    uses: list[Capability] = Field(
        default_factory=list,
        description="Capabilities the run uses when the host provides them.",
    )
    send_policy: Literal["human_approval"] = "human_approval"

    @model_validator(mode="after")
    def _references_resolve(self) -> "Playbook":
        output_names = [output.name for output in self.outputs]
        if len(set(output_names)) != len(output_names):
            raise ValueError("output names must be unique")
        step_ids = [step.id for step in self.steps]
        if len(set(step_ids)) != len(step_ids):
            raise ValueError("step ids must be unique")
        for step in self.steps:
            unknown = [name for name in step.produces if name not in output_names]
            if unknown:
                raise ValueError(
                    f"step {step.id!r} produces undeclared outputs: {unknown}"
                )
        produced = {name for step in self.steps for name in step.produces}
        missing = [name for name in output_names if name not in produced]
        if missing:
            raise ValueError(f"outputs no step produces: {missing}")
        input_names = {item.name for item in self.inputs}
        for step in self.steps:
            undeclared = sorted(
                set(_PLACEHOLDER.findall(step.instructions)) - input_names
            )
            if undeclared:
                raise ValueError(
                    f"step {step.id!r} uses undeclared inputs: {undeclared}"
                )
        return self


def load_playbook(path: Path) -> Playbook:
    """Load and validate one playbook file. The file name must match its id."""
    data = yaml.safe_load(path.read_text(encoding="utf-8"))
    playbook = Playbook.model_validate(data)
    if path.stem != playbook.id:
        raise ValueError(f"{path.name}: file name must be {playbook.id}.yaml")
    return playbook


def load_playbooks(directory: Path) -> list[Playbook]:
    """Load every playbook in ``directory``. Any invalid file is an error."""
    playbooks = [load_playbook(path) for path in sorted(directory.glob("*.yaml"))]
    ids = [playbook.id for playbook in playbooks]
    if len(set(ids)) != len(ids):
        raise ValueError("playbook ids must be unique")
    return playbooks


class PlaybookScan(BaseModel):
    """The valid playbooks in a folder, and why each other file was skipped."""

    playbooks: list[Playbook] = Field(default_factory=list)
    invalid: dict[str, str] = Field(
        default_factory=dict,
        description="File stem to the reason the file was skipped.",
    )


def scan_playbooks(directory: Path) -> PlaybookScan:
    """Load the valid playbooks in ``directory`` and skip the rest.

    Unlike ``load_playbooks``, one bad file does not hide the others. A file
    that cannot be read or parsed, fails validation, or repeats an id already
    loaded is listed in ``invalid`` with the reason, keyed by its file stem.
    """
    scan = PlaybookScan()
    seen: set[str] = set()
    for path in sorted(directory.glob("*.yaml")):
        try:
            playbook = load_playbook(path)
        except (OSError, UnicodeDecodeError, yaml.YAMLError, ValueError) as error:
            scan.invalid[path.stem] = f"{path.name}: {_reason(error)}"
            continue
        if playbook.id in seen:
            scan.invalid[path.stem] = f"{path.name}: duplicate playbook id"
            continue
        seen.add(playbook.id)
        scan.playbooks.append(playbook)
    return scan


def _reason(error: Exception) -> str:
    if isinstance(error, ValidationError):
        return f"{error.error_count()} validation error(s): " + "; ".join(
            f"{'.'.join(str(part) for part in item['loc']) or 'playbook'}: "
            f"{item['msg']}"
            for item in error.errors()[:3]
        )
    return str(error) or type(error).__name__
