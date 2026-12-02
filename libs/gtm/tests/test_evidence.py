# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
import pytest
from pydantic import ValidationError

from northgtm_gtm import Claim, ResearchBrief


def test_unsupported_claims_are_reported(brief: ResearchBrief) -> None:
    assert [claim.id for claim in brief.unsupported_claims()] == ["c3"]
    assert brief.claim("c1").is_supported


def test_claim_citing_a_missing_source_is_rejected(brief: ResearchBrief) -> None:
    data = brief.model_dump()
    data["claims"].append(Claim(id="c4", text="x", source_ids=["nope"]).model_dump())
    with pytest.raises(ValidationError, match="cites unknown sources"):
        ResearchBrief.model_validate(data)


@pytest.mark.parametrize("field", ["claims", "sources"])
def test_ids_must_be_unique(brief: ResearchBrief, field: str) -> None:
    data = brief.model_dump()
    data[field].append(data[field][0])
    with pytest.raises(ValidationError, match="must be unique"):
        ResearchBrief.model_validate(data)


def test_brief_round_trips_through_json(brief: ResearchBrief) -> None:
    assert ResearchBrief.model_validate_json(brief.model_dump_json()) == brief
