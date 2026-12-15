# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""A Space's GTM settings: who to write to, the offer, brand voice and the
send policy every draft in the Space is checked against.

Settings are stored per Space by the host. Every field has a default, so a
Space with nothing saved behaves like the defaults of ``SendPolicy``.
"""

from pydantic import BaseModel, ConfigDict, Field, field_validator

from .outreach import SendPolicy

MIN_WORD_LIMIT = 10
MAX_WORD_LIMIT = 500
MAX_BANNED_PHRASES = 100
MAX_PHRASE_LENGTH = 200
MIN_UNSUBSCRIBE_CHARS = 10
MAX_UNSUBSCRIBE_CHARS = 200


class IdealCustomerProfile(BaseModel):
    """Who the Space writes to and which companies it targets."""

    model_config = ConfigDict(str_strip_whitespace=True)

    persona: str = Field(
        default="",
        max_length=200,
        description="Who to write to, for example a job title.",
    )
    target_companies: str = Field(
        default="",
        max_length=2000,
        description="The kind of company the Space targets.",
    )


class BrandVoice(BaseModel):
    """How drafts in the Space should sound."""

    model_config = ConfigDict(str_strip_whitespace=True)

    tone: str = Field(default="", max_length=2000)
    example_email: str = Field(
        default="",
        max_length=5000,
        description="An email whose style drafts follow; never its facts.",
    )

    @property
    def is_empty(self) -> bool:
        return not (self.tone.strip() or self.example_email.strip())


class SpaceSettings(BaseModel):
    """Everything a Space sets for its GTM runs, review items and drafts."""

    model_config = ConfigDict(str_strip_whitespace=True)

    icp: IdealCustomerProfile = Field(default_factory=IdealCustomerProfile)
    offer: str = Field(default="", max_length=500)
    brand_voice: BrandVoice = Field(default_factory=BrandVoice)
    send_policy: SendPolicy = Field(default_factory=SendPolicy)
    unsubscribe_line: str = Field(
        default="",
        description="Added to the end of every email saved to the drafts "
        "folder. Empty until set; 10 to 200 characters when set.",
    )

    @field_validator("unsubscribe_line")
    @classmethod
    def _bounded_unsubscribe_line(cls, line: str) -> str:
        if "\r" in line or "\n" in line:
            raise ValueError("the unsubscribe line must be one line")
        if line and not MIN_UNSUBSCRIBE_CHARS <= len(line) <= MAX_UNSUBSCRIBE_CHARS:
            raise ValueError(
                f"the unsubscribe line must be {MIN_UNSUBSCRIBE_CHARS} to "
                f"{MAX_UNSUBSCRIBE_CHARS} characters"
            )
        return line

    @field_validator("send_policy")
    @classmethod
    def _bounded_policy(cls, policy: SendPolicy) -> SendPolicy:
        if not MIN_WORD_LIMIT <= policy.max_words <= MAX_WORD_LIMIT:
            raise ValueError(
                f"max_words must be between {MIN_WORD_LIMIT} and {MAX_WORD_LIMIT}"
            )
        phrases: list[str] = []
        seen: set[str] = set()
        for raw in policy.banned_phrases:
            phrase = " ".join(raw.split())
            if not phrase or phrase.lower() in seen:
                continue
            if len(phrase) > MAX_PHRASE_LENGTH:
                raise ValueError(
                    f"a banned phrase is longer than {MAX_PHRASE_LENGTH} characters"
                )
            seen.add(phrase.lower())
            phrases.append(phrase)
        if len(phrases) > MAX_BANNED_PHRASES:
            raise ValueError(f"at most {MAX_BANNED_PHRASES} banned phrases")
        return policy.model_copy(update={"banned_phrases": phrases})
