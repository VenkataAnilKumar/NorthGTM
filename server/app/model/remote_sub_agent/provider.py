# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

from pydantic import BaseModel, model_validator
from sqlalchemy import Boolean, Column, text
from sqlmodel import JSON, Field

from app.model.abstract.model import AbstractModel, DefaultTimes


class RemoteSubAgentProvider(AbstractModel, DefaultTimes, table=True):
    id: int = Field(default=None, primary_key=True)
    user_id: int = Field(index=True)
    provider_name: str = Field(index=True)
    enabled: bool = Field(
        default=False,
        sa_column=Column(Boolean, server_default=text("false")),
    )
    api_key: str = ""
    endpoint_url: str = ""
    agent_name: str = ""
    model_name: str = ""
    config: dict | None = Field(default=None, sa_column=Column(JSON))


class RemoteSubAgentProviderIn(BaseModel):
    provider_name: str
    enabled: bool = False
    api_key: str = ""
    endpoint_url: str = ""
    agent_name: str = ""
    model_name: str = ""
    config: dict | None = None

    @model_validator(mode="after")
    def validate_enabled_config(self):
        if not self.provider_name.strip():
            raise ValueError("Remote sub agent provider requires provider_name.")

        if self.enabled and (
            not self.api_key.strip()
            or not self.endpoint_url.strip()
            or not self.agent_name.strip()
        ):
            raise ValueError(
                "Enabled remote sub agent provider requires api_key, "
                "endpoint_url, and agent_name."
            )
        return self


class RemoteSubAgentProviderOut(RemoteSubAgentProviderIn):
    id: int
    user_id: int
