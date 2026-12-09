# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

from sqlmodel import Column, Field, String

from app.model.abstract.model import AbstractModel, DefaultTimes


class UserIdCanonicalization(AbstractModel, DefaultTimes, table=True):
    """Maps legacy per-surface user ids into the Space-layer TEXT user id."""

    source: str = Field(sa_column=Column(String(64), primary_key=True))
    source_id: str = Field(sa_column=Column(String(128), primary_key=True))
    canonical_id: str = Field(sa_column=Column(String(128), nullable=False, index=True))
