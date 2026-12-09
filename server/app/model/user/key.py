# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

from enum import IntEnum, StrEnum

from pydantic import BaseModel, computed_field
from sqlalchemy_utils import ChoiceType
from sqlmodel import Column, Field, SmallInteger

from app.core.environment import env_not_empty
from app.model.abstract.model import AbstractModel, DefaultTimes


class ModelType(StrEnum):
    gpt4_1 = "gpt-4.1"
    gpt4_mini = "gpt-4.1-mini"
    gpt5_4 = "gpt-5.4"
    gemini_3_5_flash = "gemini-3.5-flash"
    gemini_3_pro = "gemini-3-pro-preview"
    minimax_m2_5 = "minimax_m2_5"


class KeyStatus(IntEnum):
    active = 1
    disabled = -1


class Key(AbstractModel, DefaultTimes, table=True):
    id: int | None = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="user.id", index=True)
    value: str = Field(max_length=255, index=True)
    inner_key: str = Field(default="", max_length=255)  # litellm内部存储的key
    status: KeyStatus = Field(sa_column=Column(ChoiceType(KeyStatus, SmallInteger())))


class KeyOut(BaseModel):
    warning_code: str | None = None
    warning_text: str | None = None
    value: str

    @computed_field(return_type=str)
    def api_url(self):
        return env_not_empty("litellm_url")
