# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

from sqlalchemy import JSON
from sqlmodel import Column, Field, SQLModel


class Plan(SQLModel, table=True):
    id: int = Field(default=None, primary_key=True)
    plan_key: str = Field(index=True, unique=True, description="Unique plan key")
    name: str = Field(index=True, unique=True, description="Plan name")
    price_month: float = Field(default=0, description="Monthly price")
    price_year: float = Field(default=0, description="Yearly price")
    daily_credits: int = Field(default=0, description="Daily credits")
    monthly_credits: int = Field(default=0, description="Monthly credits")
    storage_limit: int = Field(default=0, description="Cloud storage space (MB)")
    description: str = Field(default="", description="Plan description")
    is_active: bool = Field(default=True, description="Is the plan active")
    extra_config: dict = Field(default_factory=dict, sa_column=Column(JSON), description="Flexible extra config")
