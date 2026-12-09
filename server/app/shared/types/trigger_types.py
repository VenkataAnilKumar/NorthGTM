# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

from enum import StrEnum

class TriggerType(StrEnum):
    schedule = "schedule"
    webhook = "webhook"
    slack_trigger = "slack_trigger" 


class TriggerStatus(StrEnum):
    pending_verification = "pending_verification"
    inactive = "inactive"
    active = "active"
    stale = "stale"
    completed = "completed"


class ListenerType(StrEnum):
    workforce = "workforce"
    # chat_agent = "chat_agent"

class ExecutionType(StrEnum):
    scheduled = "scheduled"
    webhook = "webhook"
    manual = "manual"
    slack = "slack"

class ExecutionStatus(StrEnum):
    pending = "pending"
    running = "running"
    completed = "completed"
    failed = "failed"
    cancelled = "cancelled"
    missed = "missed"
    
class RequestType(StrEnum):
    GET = "GET"
    POST = "POST"