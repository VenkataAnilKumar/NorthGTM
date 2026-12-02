# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
from pathlib import Path

import pytest
from pydantic import ValidationError

from northgtm_gtm import Playbook, load_playbook, load_playbooks

CONTENT = Path(__file__).resolve().parents[3] / "content" / "playbooks"


def minimal(**overrides) -> dict:
    data = {
        "id": "demo",
        "name": "Demo",
        "description": "Demo playbook",
        "version": 1,
        "inputs": [{"name": "domain", "label": "Domain", "type": "text"}],
        "steps": [
            {
                "id": "research",
                "agent": "scout",
                "instructions": "Research {domain}.",
                "produces": ["brief"],
            }
        ],
        "outputs": [{"name": "brief", "kind": "research_brief"}],
    }
    data.update(overrides)
    return data


def test_every_shipped_playbook_is_valid() -> None:
    playbooks = load_playbooks(CONTENT)
    assert playbooks, f"no playbooks found in {CONTENT}"
    assert all(playbook.send_policy == "human_approval" for playbook in playbooks)


def test_playbooks_cannot_skip_review() -> None:
    with pytest.raises(ValidationError):
        Playbook.model_validate(minimal(send_policy="auto_send"))


def test_undeclared_input_placeholder_is_rejected() -> None:
    steps = minimal()["steps"]
    steps[0]["instructions"] = "Research {domian}."
    with pytest.raises(ValidationError, match="undeclared inputs"):
        Playbook.model_validate(minimal(steps=steps))


def test_steps_must_produce_declared_outputs() -> None:
    outputs = [*minimal()["outputs"], {"name": "draft", "kind": "draft"}]
    with pytest.raises(ValidationError, match="outputs no step produces"):
        Playbook.model_validate(minimal(outputs=outputs))


def test_unknown_fields_are_rejected() -> None:
    with pytest.raises(ValidationError):
        Playbook.model_validate(minimal(auto_send=True))


def test_choice_inputs_need_options() -> None:
    inputs = [{"name": "tier", "label": "Tier", "type": "choice"}]
    steps = minimal()["steps"]
    steps[0]["instructions"] = "Research."
    with pytest.raises(ValidationError, match="needs options"):
        Playbook.model_validate(minimal(inputs=inputs, steps=steps))


def test_file_name_must_match_id(tmp_path: Path) -> None:
    path = tmp_path / "other.yaml"
    path.write_text(
        "id: demo\nname: Demo\ndescription: d\nversion: 1\n"
        "steps:\n  - id: s\n    agent: scout\n    instructions: Go.\n"
        "    produces: [brief]\n"
        "outputs:\n  - name: brief\n    kind: research_brief\n",
        encoding="utf-8",
    )
    with pytest.raises(ValueError, match="file name must be demo.yaml"):
        load_playbook(path)
