# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""Campaign rules without storage: which contact a campaign run writes to,
and the seniority it gives them."""

import re
from collections.abc import Iterable, Sequence
from typing import Protocol, TypeVar

from .accounts import Seniority
from .mail import is_suppressed


class CandidateContact(Protocol):
    @property
    def name(self) -> str: ...
    @property
    def title(self) -> str | None: ...
    @property
    def email(self) -> str | None: ...


C = TypeVar("C", bound=CandidateContact)


def parse_title_words(text: str) -> list[str]:
    """Comma-separated words, trimmed, in order; empty entries and repeats
    (ignoring case) are dropped."""
    words: list[str] = []
    seen: set[str] = set()
    for part in text.split(","):
        word = part.strip()
        if word and word.casefold() not in seen:
            seen.add(word.casefold())
            words.append(word)
    return words


def match_contact(
    contacts: Iterable[C], words: Sequence[str], suppressed: frozenset[str] | set[str]
) -> C | None:
    """The first contact whose title contains a word, ignoring case, trying
    the words in order; among a word's matches, those with an email first,
    then by name. A contact whose email is suppressed is passed over."""
    usable = [
        contact
        for contact in contacts
        if not (contact.email and is_suppressed(contact.email, suppressed))
    ]
    for word in words:
        needle = word.casefold()
        matches = [
            contact
            for contact in usable
            if contact.title and needle in contact.title.casefold()
        ]
        if matches:
            matches.sort(
                key=lambda contact: (not contact.email, contact.name.casefold())
            )
            return matches[0]
    return None


def _words(*names: str) -> re.Pattern[str]:
    return re.compile(r"\b(?:" + "|".join(names) + r")\b", re.IGNORECASE)


_VICE_PRESIDENT = _words(r"vice[\s-]+president")
_VP = _words("vp", "svp", "evp")
_C_LEVEL = _words(
    "chief",
    "ceo",
    "cfo",
    "cto",
    "coo",
    "cmo",
    "cro",
    "president",
    "founder",
    "co-founder",
)


def raised_seniority(title: str | None, picked: Seniority) -> Seniority:
    """``picked``, raised to VP by VP, SVP, EVP or Vice President in the
    title, and to C-level by Chief, CEO, CFO, CTO, COO, CMO, CRO, President
    (not in Vice President), Founder or Co-founder. Whole words, any case.
    Never lower than ``picked``."""
    if not title:
        return picked
    floor = picked
    if _VICE_PRESIDENT.search(title) or _VP.search(title):
        floor = max(floor, Seniority.VP, key=lambda value: value.rank)
    if _C_LEVEL.search(_VICE_PRESIDENT.sub(" ", title)):
        floor = Seniority.C_LEVEL
    return floor
