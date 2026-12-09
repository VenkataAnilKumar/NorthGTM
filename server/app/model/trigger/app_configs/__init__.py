# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""
App Trigger Configuration Models

This package contains configuration models for different trigger app types.
"""

from app.model.trigger.app_configs.base_config import (
    BaseTriggerConfig,
    ActivationError,
)
from app.model.trigger.app_configs.slack_config import (
    SlackEventType,
    SlackTriggerConfig,
)
from app.model.trigger.app_configs.webhook_config import (
    WebhookTriggerConfig,
)
from app.model.trigger.app_configs.schedule_config import (
    ScheduleTriggerConfig,
)
from app.model.trigger.app_configs.config_registry import (
    get_config_class,
    get_config_schema,
    validate_config,
    register_config_class,
    get_supported_config_types,
    has_config,
    validate_activation,
)

__all__ = [
    # Base config
    "BaseTriggerConfig",
    "ActivationError",
    # Slack config
    "SlackEventType",
    "SlackTriggerConfig",
    # Webhook config
    "WebhookTriggerConfig",
    # Schedule config
    "ScheduleTriggerConfig",
    # Registry functions
    "get_config_class",
    "get_config_schema",
    "validate_config",
    "register_config_class",
    "get_supported_config_types",
    "has_config",
    "validate_activation",
]