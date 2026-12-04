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


def test_restrict_to_opened_sources_drops_unopened_web_sources(brief) -> None:
    from northgtm_gtm import restrict_to_opened_sources

    result = restrict_to_opened_sources(brief, [])
    assert [s.id for s in result.sources] == ["s2"]  # CRM source is not web
    assert result.claim("c1").source_ids == []  # relied only on the unopened page
    assert result.claim("c2").source_ids == ["s2"]
    assert [c.id for c in result.unsupported_claims()] == ["c1", "c3"]
    assert any(u.topic == "source s1" for u in result.unknowns)


def test_restrict_keeps_opened_sources_with_url_normalization(brief) -> None:
    from northgtm_gtm import restrict_to_opened_sources

    result = restrict_to_opened_sources(
        brief, ["HTTPS://Ledgerline.example/careers/#jobs"]
    )
    assert result == brief


def test_normalize_url() -> None:
    from northgtm_gtm import normalize_url

    assert normalize_url("HTTPS://A.example:443/x/") == "https://a.example/x"
    assert normalize_url("http://a.example:8080/x?q=1") == "http://a.example:8080/x?q=1"


def test_normalize_url_strips_only_the_schemes_default_port() -> None:
    from northgtm_gtm import normalize_url

    assert normalize_url("http://a.example:80/x") == "http://a.example/x"
    assert normalize_url("https://a.example:443/x") == "https://a.example/x"
    assert normalize_url("http://a.example:443/x") != normalize_url(
        "https://a.example/x"
    )
    assert normalize_url("https://a.example:80/x") != normalize_url(
        "https://a.example/x"
    )


def test_normalize_url_returns_none_for_unparsable_urls() -> None:
    from northgtm_gtm import normalize_url

    for bad in ("https://a.example:abc/x", "http://a:99999/", "", "not a url"):
        assert normalize_url(bad) is None


def test_bad_cited_url_is_unopened_not_a_crash(brief: ResearchBrief) -> None:
    from northgtm_gtm import restrict_to_opened_sources

    web = next(s for s in brief.sources if s.origin.value == "web")
    broken = brief.model_copy(
        update={
            "sources": [
                s.model_copy(update={"url": "https://a.example:abc/x"})
                if s.id == web.id
                else s
                for s in brief.sources
            ]
        }
    )
    result = restrict_to_opened_sources(broken, ["https://a.example/x"])
    assert web.id not in [s.id for s in result.sources]
