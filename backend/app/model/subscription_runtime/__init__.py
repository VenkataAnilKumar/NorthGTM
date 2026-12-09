# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

from typing import Any

from app.model.chat import Chat

SUBSCRIPTION_AUTH_SOURCES = {"codex_subscription"}


def is_subscription_auth(options: Chat) -> bool:
    return options.auth_source in SUBSCRIPTION_AUTH_SOURCES


def apply_subscription_runtime(
    options: Chat,
    effective_config: dict[str, Any],
    extra_params: dict[str, Any],
    *,
    force_refresh: bool = False,
) -> tuple[dict[str, Any], dict[str, Any]]:
    if options.auth_source == "codex_subscription":
        from app.model.subscription_runtime.codex import (
            apply_codex_subscription_runtime,
        )

        return apply_codex_subscription_runtime(
            options,
            effective_config,
            extra_params,
            force_refresh=force_refresh,
        )

    return effective_config, extra_params
