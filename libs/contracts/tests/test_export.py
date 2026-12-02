# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
import json
from pathlib import Path

from northgtm_contracts import CONTRACTS, render, stale_files
from northgtm_contracts.export import main, write


def test_committed_schemas_match_the_models() -> None:
    """Fails when a model changed without regenerating its schema.

    Fix: run `uv run northgtm-contracts` in libs/ and commit the result.
    """
    assert stale_files() == []


def test_every_contract_renders_valid_json_schema() -> None:
    for name, model in CONTRACTS.items():
        schema = json.loads(render(model))
        assert schema["title"] == model.__name__, name
        assert schema["type"] == "object", name


def test_check_detects_drift_and_leftovers(tmp_path: Path) -> None:
    write(tmp_path)
    assert stale_files(tmp_path) == []
    (tmp_path / "draft.schema.json").write_text("{}\n", encoding="utf-8")
    (tmp_path / "removed.schema.json").write_text("{}\n", encoding="utf-8")
    assert stale_files(tmp_path) == ["draft.schema.json", "removed.schema.json"]


def test_check_mode_exit_code(capsys) -> None:
    assert main(["--check"]) == 0
    assert "up to date" in capsys.readouterr().out
