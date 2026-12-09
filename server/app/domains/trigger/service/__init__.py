# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""Trigger domain services."""

from app.domains.trigger.service.trigger_service import TriggerService, get_trigger_service
from app.domains.trigger.service.trigger_schedule_service import TriggerScheduleService
from app.domains.trigger.service.app_handler_service import (
    BaseAppHandler,
    SlackAppHandler,
    DefaultWebhookHandler,
    ScheduleAppHandler,
    AppHandlerResult,
    get_app_handler,
    get_schedule_handler,
    register_app_handler,
    get_supported_trigger_types,
)

__all__ = [
    "TriggerService",
    "get_trigger_service",
    "TriggerScheduleService",
    "BaseAppHandler",
    "SlackAppHandler",
    "DefaultWebhookHandler",
    "ScheduleAppHandler",
    "AppHandlerResult",
    "get_app_handler",
    "get_schedule_handler",
    "register_app_handler",
    "get_supported_trigger_types",
]
