# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

from pydantic import BaseModel

from app.remote_sub_agent.constants import DEFAULT_REMOTE_SUB_AGENT_PROVIDER


class GeminiRemoteSubAgentConfig(BaseModel):
    api_key: str | None = None
    base_url: str | None = None
    agent_name: str | None = None
    max_wall_time_seconds: int | None = None
    poll_interval_seconds: float | None = None


class ModelArkRemoteSubAgentConfig(BaseModel):
    api_key: str | None = None
    base_url: str | None = None
    agent_name: str | None = None
    environment_id: str | None = None
    max_wall_time_seconds: int | None = None


class RemoteSubAgentConfig(BaseModel):
    enabled: bool = False
    provider: str = DEFAULT_REMOTE_SUB_AGENT_PROVIDER
    gemini_agents: GeminiRemoteSubAgentConfig | None = None
    modelark_agents: ModelArkRemoteSubAgentConfig | None = None
