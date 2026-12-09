# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

from enum import IntEnum
from typing import Literal

from pydantic import AliasChoices, BaseModel, Field as PydanticField, field_validator
from sqlalchemy import Boolean, Column, SmallInteger, String, event, text
from sqlalchemy_utils import ChoiceType
from sqlmodel import JSON, Field

from app.model.abstract.model import AbstractModel, DefaultTimes
from app.model.provider.execution_revision import after_create


class VaildStatus(IntEnum):
    not_valid = 1
    is_valid = 2


class Provider(AbstractModel, DefaultTimes, table=True):
    id: int = Field(default=None, primary_key=True)
    user_id: int = Field(index=True)
    provider_name: str
    model_type: str
    api_key: str
    # Assigned by database triggers. It is random, never a hash of a key/token.
    execution_revision: str = Field(default="", sa_column=Column(String(32), nullable=False, server_default=text("''")))
    endpoint_url: str = ""
    encrypted_config: dict | None = Field(default=None, sa_column=Column(JSON))
    prefer: bool = Field(default=False, sa_column=Column(Boolean, server_default=text("false")))
    is_valid: VaildStatus = Field(
        default=VaildStatus.not_valid,
        sa_column=Column("is_vaild", ChoiceType(VaildStatus, SmallInteger()), server_default=text("1")),
    )


class ProviderIn(BaseModel):
    provider_name: str
    model_type: str
    api_key: str
    endpoint_url: str
    encrypted_config: dict | None = None
    is_valid: VaildStatus = PydanticField(
        default=VaildStatus.not_valid,
        validation_alias=AliasChoices("is_valid", "is_vaild"),
    )
    prefer: bool = False

    @field_validator("is_valid", mode="before")
    @classmethod
    def normalize_is_valid(cls, value):
        if isinstance(value, bool):
            return VaildStatus.is_valid if value else VaildStatus.not_valid
        return value


class ProviderPreferIn(BaseModel):
    provider_id: int


class ProviderOut(ProviderIn):
    id: int
    user_id: int
    prefer: bool
    model_type: str | None = None


class ProviderModelMetadata(BaseModel):
    """Account-scoped catalog projection; never includes a local binding or secret."""

    category: Literal["custom", "local"]
    model_platform: str
    model_type: str
    available: bool

    @classmethod
    def from_projection(
        cls,
        provider_name: str,
        model_type: str,
        is_valid: VaildStatus,
        configured_model_platform: str | None,
        configured_model_type: str | None,
    ) -> "ProviderModelMetadata":
        """Accept only projected scalars, so discovery never needs a Provider row."""
        platform = configured_model_platform or provider_name
        model_type = configured_model_type or model_type
        local = provider_name in {"ollama", "vllm", "sglang", "lmstudio", "llama.cpp"}
        return cls(
            category="local" if local else "custom",
            model_platform=platform,
            model_type=model_type,
            available=bool(model_type) and is_valid == VaildStatus.is_valid,
        )


event.listen(Provider.__table__, "after_create", after_create)
