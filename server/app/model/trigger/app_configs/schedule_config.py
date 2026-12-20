# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""
Schedule Trigger Configuration Models

Minimal configuration for scheduled triggers. Schedule details (time, day, weekday)
are handled by custom_cron_expression. This config only handles:
- date: For one-time executions (cron has no year)
- expirationDate: For recurring schedules with an end date
"""

from datetime import datetime, timezone
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError
from typing import Literal, Optional, Tuple
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.model.trigger.app_configs.base_config import BaseTriggerConfig


GTM_MAX_FAILURE_COUNT = 3


class GtmCampaignRunSettings(BaseModel):
    """The run settings a campaign schedule starts its campaign with."""

    model_config = ConfigDict(extra="forbid")

    playbook_id: Literal["account-outreach", "outbound-sequence"]
    persona: str = Field(min_length=1, max_length=2000)
    angle: str = Field(max_length=2000)
    title_words: str = Field(min_length=1, max_length=2000)
    # The Brain's seniority values; it refuses a firing with any other.
    seniority: Literal["individual", "manager", "director", "vp", "c_level"]
    scope: Literal["all", "without_draft"]

    @field_validator("title_words")
    @classmethod
    def some_word(cls, value: str) -> str:
        # As the Brain reads them: comma-separated, blanks ignored.
        if not any(part.strip() for part in value.split(",")):
            raise ValueError("At least one title word is needed")
        return value


class GtmScheduleSpec(BaseModel):
    """What a GTM schedule runs: a campaign run or a HubSpot digest."""

    model_config = ConfigDict(extra="forbid")

    kind: Literal["campaign_run", "hubspot_digest"]
    campaign_id: str | None = Field(default=None, min_length=1)
    run: GtmCampaignRunSettings | None = None

    @model_validator(mode="after")
    def match_kind(self) -> "GtmScheduleSpec":
        if self.kind == "campaign_run" and (self.campaign_id is None or self.run is None):
            raise ValueError("A campaign_run schedule needs campaign_id and run")
        if self.kind == "hubspot_digest" and (self.campaign_id is not None or self.run is not None):
            raise ValueError("A hubspot_digest schedule takes no campaign_id or run")
        return self


def gtm_spec(config: dict | None) -> dict | None:
    """The `gtm` part of a trigger config, or None for a Session trigger."""
    return (config or {}).get("gtm")


class ScheduleTriggerConfig(BaseTriggerConfig):
    """
    Minimal schedule trigger configuration.
    
    The cron expression handles time, day, weekday, and month scheduling.
    This config only handles what cron cannot:
    - date: Full date for one-time execution (cron has no year)
    - expirationDate: End date for recurring schedules
    
    Examples:
        Once (One-time execution):
        {
            "date": "2026-03-15"
        }
        
        Daily/Weekly/Monthly (no expiration):
        {}
        
        Daily/Weekly/Monthly (with expiration):
        {
            "expirationDate": "2026-06-30"
        }
    """
    
    timezone: Optional[str] = Field(default=None, description="IANA time zone for local cron times")
    gtm: GtmScheduleSpec | None = Field(default=None, description="What a GTM schedule runs")

    @field_validator("timezone")
    @classmethod
    def validate_timezone(cls, value: Optional[str]) -> Optional[str]:
        if value is not None:
            try:
                ZoneInfo(value)
            except (ZoneInfoNotFoundError, ValueError, TypeError) as exc:
                raise ValueError("Timezone must be an IANA time zone") from exc
        return value

    # Date for one-time execution (YYYY-MM-DD format)
    # Required when is_single_execution=True because cron has no year
    date: Optional[str] = Field(
        default=None,
        description="Full date for one-time execution (YYYY-MM-DD). Required for is_single_execution=True since cron has no year."
    )
    
    # Expiration date for recurring schedules (YYYY-MM-DD format)
    expirationDate: Optional[str] = Field(
        default=None,
        description="End date for recurring schedules (YYYY-MM-DD). Schedule will be marked as completed after this date."
    )

    @field_validator("date")
    @classmethod
    def validate_date_format(cls, v: Optional[str]) -> Optional[str]:
        """Validate that date is in YYYY-MM-DD format."""
        if v is None:
            return None
        
        try:
            datetime.strptime(v, "%Y-%m-%d")
        except ValueError:
            raise ValueError("Date must be in YYYY-MM-DD format")
        
        return v

    @field_validator("expirationDate")
    @classmethod
    def validate_expiration_date_format(cls, v: Optional[str]) -> Optional[str]:
        """Validate that expiration date is in YYYY-MM-DD format."""
        if v is None:
            return None
        
        try:
            datetime.strptime(v, "%Y-%m-%d")
        except ValueError:
            raise ValueError("Expiration date must be in YYYY-MM-DD format")
        
        return v

    def is_expired(self, check_date: Optional[datetime] = None) -> bool:
        """
        Check if the schedule has expired.
        
        For one-time (date is set): Check if date has passed
        For recurring (expirationDate is set): Check if expiration date has passed
        
        Args:
            check_date: Date to check against (defaults to now)
            
        Returns:
            True if the schedule has expired, False otherwise
        """
        if check_date is None:
            check_date = datetime.now(timezone.utc)
        
        zone = ZoneInfo(self.timezone) if self.timezone else timezone.utc
        if check_date.tzinfo is None:
            check_date = check_date.replace(tzinfo=timezone.utc)

        # One-time execution: check if date has passed
        if self.date:
            execution_date = datetime.strptime(self.date, "%Y-%m-%d").replace(
                hour=23, minute=59, second=59, microsecond=999999, tzinfo=zone
            )
            return check_date > execution_date
        
        # Recurring with expiration: check if expiration date has passed
        if self.expirationDate:
            expiration = datetime.strptime(self.expirationDate, "%Y-%m-%d").replace(
                hour=23, minute=59, second=59, microsecond=999999, tzinfo=zone
            )
            return check_date > expiration
        
        # No expiration set
        return False

    def should_execute(self, check_date: Optional[datetime] = None) -> Tuple[bool, str]:
        """
        Check if the schedule should execute.
        
        Args:
            check_date: Date to check against (defaults to now)
            
        Returns:
            Tuple of (should_execute, reason)
        """
        if self.is_expired(check_date):
            return False, "schedule_expired"
        
        return True, "ok"

    @classmethod
    def validate_config(cls, config_data: dict) -> "ScheduleTriggerConfig":
        """Validate and return a ScheduleTriggerConfig instance."""
        return cls(**config_data)
