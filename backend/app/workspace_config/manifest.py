# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""Safe parser for shareable Workspace Bundle manifests."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import yaml

from app.workspace_config.models import (
    WorkspaceBundleManifest,
    WorkspaceConfigError,
    assert_manifest_secret_free,
)


def parse_workspace_manifest(value: str | bytes) -> WorkspaceBundleManifest:
    try:
        payload: Any = yaml.safe_load(value)
    except yaml.YAMLError as exc:
        raise WorkspaceConfigError("invalid Workspace Bundle YAML") from exc
    if not isinstance(payload, dict):
        raise WorkspaceConfigError(
            "Workspace Bundle manifest must be a YAML mapping"
        )
    # Run this before Pydantic so callers receive the typed privacy-boundary
    # error instead of a generic wrapped ValidationError.
    assert_manifest_secret_free(payload)
    return WorkspaceBundleManifest.model_validate(payload)


def load_workspace_manifest(path: Path) -> WorkspaceBundleManifest:
    if path.name != "workspace.yaml":
        raise WorkspaceConfigError(
            "Workspace Bundle manifest must be named workspace.yaml"
        )
    return parse_workspace_manifest(path.read_text(encoding="utf-8"))
