# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""Export JSON Schema for every public contract model.

The schemas in libs/contracts/schemas are committed. Generated clients (for
example the TypeScript types in phase 2) are built from them, so a model
change shows up as a schema diff in review.

    uv run northgtm-contracts          # write schemas
    uv run northgtm-contracts --check  # fail if committed schemas are stale
"""

import argparse
import json
import sys
from pathlib import Path

from pydantic import BaseModel

from northgtm_gtm import (
    Account,
    Battlecard,
    Contact,
    Draft,
    LaunchKit,
    PipelineDigest,
    Playbook,
    PlaybookRun,
    ResearchBrief,
    ReviewItem,
    SendPolicy,
    Sequence,
    Signal,
    SpaceSettings,
)

CONTRACTS: dict[str, type[BaseModel]] = {
    "account": Account,
    "battlecard": Battlecard,
    "contact": Contact,
    "draft": Draft,
    "launch-kit": LaunchKit,
    "pipeline-digest": PipelineDigest,
    "playbook": Playbook,
    "playbook-run": PlaybookRun,
    "research-brief": ResearchBrief,
    "review-item": ReviewItem,
    "send-policy": SendPolicy,
    "sequence": Sequence,
    "space-settings": SpaceSettings,
    "signal": Signal,
}

SCHEMA_DIR = Path(__file__).resolve().parents[2] / "schemas"


def render(model: type[BaseModel]) -> str:
    schema = model.model_json_schema(mode="serialization")
    return json.dumps(schema, indent=2, sort_keys=True) + "\n"


def stale_files(directory: Path = SCHEMA_DIR) -> list[str]:
    """Names of schema files that are missing, outdated or no longer exported."""
    problems: list[str] = []
    for name, model in CONTRACTS.items():
        path = directory / f"{name}.schema.json"
        if not path.exists() or path.read_text(encoding="utf-8") != render(model):
            problems.append(path.name)
    expected = {f"{name}.schema.json" for name in CONTRACTS}
    problems.extend(
        sorted(
            p.name for p in directory.glob("*.schema.json") if p.name not in expected
        )
    )
    return problems


def write(directory: Path = SCHEMA_DIR) -> None:
    directory.mkdir(parents=True, exist_ok=True)
    expected = set()
    for name, model in CONTRACTS.items():
        path = directory / f"{name}.schema.json"
        path.write_text(render(model), encoding="utf-8")
        expected.add(path.name)
    for path in directory.glob("*.schema.json"):
        if path.name not in expected:
            path.unlink()


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument(
        "--check", action="store_true", help="fail if committed schemas are stale"
    )
    args = parser.parse_args(argv)
    if args.check:
        problems = stale_files()
        if problems:
            print(
                "Contract schemas are out of date: "
                + ", ".join(problems)
                + "\nRun `uv run northgtm-contracts` in libs/ and commit the result.",
                file=sys.stderr,
            )
            return 1
        print(f"{len(CONTRACTS)} contract schemas are up to date.")
        return 0
    write()
    print(f"Wrote {len(CONTRACTS)} contract schemas to {SCHEMA_DIR}.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
