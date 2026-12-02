# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
from datetime import UTC, datetime

import pytest

from northgtm_gtm import (
    Channel,
    Claim,
    Contact,
    Draft,
    Provenance,
    ResearchBrief,
    SendPolicy,
    Seniority,
    Source,
    SourceOrigin,
    Unknown,
)

NOW = datetime(2026, 12, 2, 9, 0, tzinfo=UTC)


@pytest.fixture
def brief() -> ResearchBrief:
    return ResearchBrief(
        account_id="ledgerline",
        sources=[
            Source(
                id="s1",
                title="Careers: 6 open SDR roles",
                origin=SourceOrigin.WEB,
                url="https://ledgerline.example/careers",
                retrieved_at=NOW,
            ),
            Source(
                id="s2",
                title="HubSpot account record",
                origin=SourceOrigin.CRM,
                retrieved_at=NOW,
            ),
        ],
        claims=[
            Claim(id="c1", text="Six SDR roles opened this quarter", source_ids=["s1"]),
            Claim(id="c2", text="Matches Segment A", source_ids=["s1", "s2"]),
            Claim(id="c3", text="Probably unhappy with their tools"),
        ],
        unknowns=[Unknown(topic="current sales-engagement tool")],
        produced_by=Provenance(
            agent="scout",
            agent_version="5",
            context_versions={"icp": "4", "voice": "2"},
            created_at=NOW,
        ),
    )


@pytest.fixture
def contact() -> Contact:
    return Contact(
        id="dev",
        account_id="ledgerline",
        name="Dev Patel",
        title="Head of RevOps",
        seniority=Seniority.DIRECTOR,
    )


@pytest.fixture
def draft() -> Draft:
    return Draft(
        id="d1",
        account_id="ledgerline",
        contact_id="dev",
        channel=Channel.EMAIL,
        subject="Research before the six new SDRs start",
        body="Hi Dev, saw six SDR roles open. Worth a 15-minute look?",
        claim_ids=["c1"],
    )


@pytest.fixture
def policy() -> SendPolicy:
    return SendPolicy(max_words=90, banned_phrases=["circle back", "synergy"])
