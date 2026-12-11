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


def _write_valid(directory: Path, playbook_id: str) -> None:
    (directory / f"{playbook_id}.yaml").write_text(
        f"id: {playbook_id}\nname: Demo\ndescription: d\nversion: 1\n"
        "steps:\n  - id: s\n    agent: scout\n    instructions: Go.\n"
        "    produces: [brief]\n"
        "outputs:\n  - name: brief\n    kind: research_brief\n",
        encoding="utf-8",
    )


def test_scan_skips_invalid_files_and_keeps_the_valid_ones(tmp_path: Path) -> None:
    from northgtm_gtm import scan_playbooks

    _write_valid(tmp_path, "alpha")
    _write_valid(tmp_path, "omega")
    (tmp_path / "broken-yaml.yaml").write_text("id: [unclosed\n", encoding="utf-8")
    (tmp_path / "bad-schema.yaml").write_text(
        "id: bad-schema\nname: x\n", encoding="utf-8"
    )
    (tmp_path / "empty.yaml").write_text("", encoding="utf-8")
    (tmp_path / "misnamed.yaml").write_text(
        (tmp_path / "alpha.yaml").read_text(encoding="utf-8"), encoding="utf-8"
    )

    scan = scan_playbooks(tmp_path)

    assert [p.id for p in scan.playbooks] == ["alpha", "omega"]
    assert sorted(scan.invalid) == ["bad-schema", "broken-yaml", "empty", "misnamed"]
    assert scan.invalid["bad-schema"].startswith("bad-schema.yaml: ")
    assert "validation error" in scan.invalid["bad-schema"]
    assert "file name must be alpha.yaml" in scan.invalid["misnamed"]


def test_scan_of_the_shipped_playbooks_finds_nothing_invalid() -> None:
    from northgtm_gtm import scan_playbooks

    scan = scan_playbooks(CONTENT)
    assert scan.invalid == {}
    assert [p.id for p in scan.playbooks] == [p.id for p in load_playbooks(CONTENT)]


def test_load_playbooks_still_fails_on_any_invalid_file(tmp_path: Path) -> None:
    _write_valid(tmp_path, "alpha")
    (tmp_path / "bad.yaml").write_text("id: bad\n", encoding="utf-8")
    with pytest.raises(ValidationError):
        load_playbooks(tmp_path)


def test_outreach_playbook_declares_what_it_uses() -> None:
    from northgtm_gtm import Capability

    playbook = load_playbook(CONTENT / "account-outreach.yaml")
    assert playbook.requires == [Capability.WEB_FETCH]
    labels = {item.name: item.label for item in playbook.inputs}
    assert labels["angle"] == "Offer"


def test_unknown_capability_is_rejected() -> None:
    with pytest.raises(ValidationError):
        Playbook.model_validate(minimal(requires=["teleport"]))


def test_outreach_playbook_uses_search_and_browser_when_provided() -> None:
    from northgtm_gtm import Capability

    playbook = load_playbook(CONTENT / "account-outreach.yaml")
    assert playbook.version == 4
    assert playbook.uses == [Capability.SEARCH, Capability.BROWSER]


def test_uses_defaults_to_nothing() -> None:
    assert Playbook.model_validate(minimal()).uses == []
