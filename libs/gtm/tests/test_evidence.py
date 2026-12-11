# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
import pytest
from pydantic import ValidationError

from northgtm_gtm import Claim, ResearchBrief, SourceOrigin
from northgtm_gtm.evidence import normalize_url as normalize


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

    result = restrict_to_opened_sources(brief, [], verified_origins=[SourceOrigin.CRM])
    assert [s.id for s in result.sources] == ["s2"]  # the verified CRM source
    assert result.claim("c1").source_ids == []  # relied only on the unopened page
    assert result.claim("c2").source_ids == ["s2"]
    assert [c.id for c in result.unsupported_claims()] == ["c1", "c3"]
    assert any(u.topic == "source s1" for u in result.unknowns)


def test_restrict_keeps_opened_sources_with_url_normalization(brief) -> None:
    from northgtm_gtm import restrict_to_opened_sources

    result = restrict_to_opened_sources(
        brief,
        ["HTTPS://Ledgerline.example/careers/#jobs"],
        verified_origins=[SourceOrigin.CRM],
    )
    assert result == brief


@pytest.mark.parametrize(
    "origin", [SourceOrigin.CRM, SourceOrigin.FILE, SourceOrigin.HUMAN]
)
def test_restrict_drops_non_web_sources_no_tool_can_verify(
    brief: ResearchBrief, origin: SourceOrigin
) -> None:
    from northgtm_gtm import restrict_to_opened_sources

    only = brief.model_copy(
        update={
            "sources": [
                s.model_copy(update={"origin": origin}) if s.id == "s2" else s
                for s in brief.sources
            ]
        }
    )
    result = restrict_to_opened_sources(only, ["https://ledgerline.example/careers"])
    assert [s.id for s in result.sources] == ["s1"]  # the opened web page stays
    assert result.claim("c2").source_ids == ["s1"]  # still supported by s1
    note = next(u for u in result.unknowns if u.topic == "source s2")
    assert f"no tool can verify {origin.value} sources" in note.note
    assert "claims relying only on it are unsupported" in note.note


def test_claim_citing_only_a_non_web_source_becomes_unsupported(
    brief: ResearchBrief,
) -> None:
    from northgtm_gtm import restrict_to_opened_sources

    crm_only = brief.model_copy(
        update={
            "claims": [
                *brief.claims,
                Claim(id="c4", text="Renewal is in March", source_ids=["s2"]),
            ]
        }
    )
    result = restrict_to_opened_sources(
        crm_only, ["https://ledgerline.example/careers"]
    )
    assert "c4" in [c.id for c in result.unsupported_claims()]


def test_verified_origins_never_trusts_web_sources(brief: ResearchBrief) -> None:
    from northgtm_gtm import restrict_to_opened_sources

    result = restrict_to_opened_sources(
        brief, [], verified_origins=[SourceOrigin.WEB, SourceOrigin.CRM]
    )
    assert "s1" not in [s.id for s in result.sources]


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


def _signal(**overrides) -> dict:
    return {
        "id": "g1",
        "kind": "hiring",
        "summary": "Opened six SDR roles",
        "occurred_on": "2026-11",
        "source_ids": ["s1"],
        **overrides,
    }


def _with_signals(brief: ResearchBrief, *signals: dict) -> ResearchBrief:
    data = brief.model_dump(mode="json")
    data["signals"] = list(signals)
    return ResearchBrief.model_validate(data)


def test_a_brief_stored_before_signals_still_loads(brief: ResearchBrief) -> None:
    data = brief.model_dump(mode="json")
    del data["signals"]
    assert ResearchBrief.model_validate(data).signals == []


def test_signals_are_kept_apart_from_claims(brief: ResearchBrief) -> None:
    result = _with_signals(brief, _signal())
    [signal] = result.signals
    assert signal.kind == "hiring" and signal.occurred_on == "2026-11"
    assert [c.id for c in result.claims] == ["c1", "c2", "c3"]


def test_a_signal_with_no_source_becomes_an_unknown(brief: ResearchBrief) -> None:
    result = _with_signals(
        brief, _signal(), _signal(id="g2", summary="Raised a round", source_ids=[])
    )
    assert [s.id for s in result.signals] == ["g1"]
    assert result.unknowns[-1].topic == "signal g2"
    assert "Raised a round" in result.unknowns[-1].note


def test_a_signal_citing_a_missing_source_is_rejected(brief: ResearchBrief) -> None:
    with pytest.raises(ValidationError, match="cites unknown sources"):
        _with_signals(brief, _signal(source_ids=["nope"]))


@pytest.mark.parametrize(
    "overrides",
    [
        {"kind": "web_visit"},  # needs a provider, not research
        {"kind": "rumour"},
        {"occurred_on": "2026-13"},
        {"occurred_on": "2026-02-30"},
        {"occurred_on": "Nov 2026"},
        {"summary": ""},
        {"summary": "x" * 301},
    ],
)
def test_invalid_signals_are_rejected(brief: ResearchBrief, overrides: dict) -> None:
    with pytest.raises(ValidationError):
        _with_signals(brief, _signal(**overrides))


@pytest.mark.parametrize("date", [None, "2026", "2026-11", "2026-11-30"])
def test_a_signal_date_has_the_precision_the_page_gives(
    brief: ResearchBrief, date: str | None
) -> None:
    [signal] = _with_signals(brief, _signal(occurred_on=date)).signals
    assert signal.occurred_on == date


def test_at_most_10_signals(brief: ResearchBrief) -> None:
    ten = [_signal(id=f"g{i}") for i in range(10)]
    assert len(_with_signals(brief, *ten).signals) == 10
    with pytest.raises(ValidationError):
        _with_signals(brief, *ten, _signal(id="g10"))


def test_signal_ids_must_be_unique(brief: ResearchBrief) -> None:
    with pytest.raises(ValidationError, match="must be unique"):
        _with_signals(brief, _signal(), _signal())


def test_restrict_removes_signals_that_cite_only_unopened_pages(brief) -> None:
    from northgtm_gtm import restrict_to_opened_sources

    with_signals = _with_signals(
        brief,
        _signal(id="g1", source_ids=["s1"]),
        _signal(id="g2", summary="CRM says renewal", source_ids=["s2"]),
        _signal(id="g3", source_ids=["s1", "s2"]),
    )
    result = restrict_to_opened_sources(
        with_signals, ["https://ledgerline.example/careers"]
    )
    assert [(s.id, s.source_ids) for s in result.signals] == [
        ("g1", ["s1"]),
        ("g3", ["s1"]),
    ]
    removed = [u for u in result.unknowns if u.topic == "signal g2"]
    assert removed and "no page opened during research" in removed[0].note


PAGE = (
    "Ledgerline is hiring. We have 6 open SDR roles in Austin, "
    "posted this quarter. Apply at https://ledgerline.example/careers/apply"
)
PAGES = {"https://ledgerline.example/careers": [PAGE]}


def _web_brief(brief: ResearchBrief, **claim_quotes: str | None) -> ResearchBrief:
    from northgtm_gtm import restrict_to_opened_sources

    web = restrict_to_opened_sources(brief, ["https://ledgerline.example/careers"])
    claims = [
        c.model_copy(update={"quote": claim_quotes.get(c.id)}) for c in web.claims
    ]
    return web.model_copy(update={"claims": claims})


def test_check_quotes_keeps_a_claim_whose_quote_is_on_its_page(brief) -> None:
    from northgtm_gtm import check_quotes

    result = check_quotes(
        _web_brief(brief, c1="6 open SDR roles in Austin", c2="Ledgerline is hiring"),
        PAGES,
    )
    assert result.claim("c1").source_ids == ["s1"]
    assert result.claim("c1").quote_source_id == "s1"
    assert result.claim("c2").quote_source_id == "s1"
    assert not any(u.topic.startswith("claim") for u in result.unknowns)


@pytest.mark.parametrize(
    ("quote", "problem"),
    [
        (None, "no quote from a cited page"),
        ("   ", "no quote from a cited page"),
        ("12 open SDR roles in Austin", "isn't on any page it cites"),
        ("SDR roles", "isn't 20 to 300 characters"),
        ("x" * 301, "isn't 20 to 300 characters"),
        # A link is always in the page text, so it proves nothing.
        ("https://ledgerline.example/careers/apply", "isn't 20 to 300 characters"),
    ],
)
def test_check_quotes_unsupports_a_claim_without_a_matching_quote(
    brief, quote, problem
) -> None:
    from northgtm_gtm import check_quotes

    result = check_quotes(_web_brief(brief, c1=quote, c2="Ledgerline is hiring"), PAGES)
    claim = result.claim("c1")
    assert claim.source_ids == [] and claim.quote_source_id is None
    assert not claim.is_supported
    note = next(u.note for u in result.unknowns if u.topic == "claim c1")
    assert note.startswith("Six SDR roles opened this quarter: ")
    assert problem in note and note.endswith("so it is unsupported")


def test_check_quotes_ignores_case_spacing_quote_marks_dashes_and_nfkc(brief) -> None:
    from northgtm_gtm import check_quotes

    pages = {
        "https://ledgerline.example/careers": [
            "We’re hiring — 6 open SDR roles, ofﬁce in Austin"
        ]
    }
    result = check_quotes(
        _web_brief(brief, c1="WE'RE HIRING - 6 open  SDR roles, office in Austin"),
        pages,
    )
    assert result.claim("c1").quote_source_id == "s1"


def test_check_quotes_looks_in_every_text_opened_for_a_page(brief) -> None:
    from northgtm_gtm import check_quotes

    pages = {"https://ledgerline.example/careers": ["Short fetch text", PAGE]}
    result = check_quotes(_web_brief(brief, c1="6 open SDR roles in Austin"), pages)
    assert result.claim("c1").quote_source_id == "s1"


def test_check_quotes_finds_pages_by_normalized_url(brief) -> None:
    from northgtm_gtm import check_quotes

    pages = {normalize("HTTPS://Ledgerline.example/careers/"): [PAGE]}
    result = check_quotes(_web_brief(brief, c1="6 open SDR roles in Austin"), pages)
    assert result.claim("c1").quote_source_id == "s1"


def test_check_quotes_leaves_unsupported_claims_alone(brief) -> None:
    from northgtm_gtm import check_quotes

    web = _web_brief(brief)
    assert check_quotes(web, PAGES).claim("c3") == web.claim("c3")


def test_check_quotes_removes_a_signal_without_a_matching_quote(brief) -> None:
    from northgtm_gtm import Signal, check_quotes

    web = _web_brief(brief, c1="6 open SDR roles in Austin")
    kept = Signal(
        id="g1",
        kind="hiring",
        summary="Hiring six SDRs",
        source_ids=["s1"],
        quote="6 open SDR roles in Austin",
    )
    dropped = Signal(
        id="g2", kind="funding", summary="Raised a Series B", source_ids=["s1"]
    )
    result = check_quotes(web.model_copy(update={"signals": [kept, dropped]}), PAGES)
    assert [(s.id, s.quote_source_id) for s in result.signals] == [("g1", "s1")]
    note = next(u.note for u in result.unknowns if u.topic == "signal g2")
    assert "no quote from a cited page, so it was removed" in note


def test_a_brief_without_quote_fields_still_loads(brief) -> None:
    data = brief.model_dump()
    for claim in data["claims"]:
        del claim["quote"], claim["quote_source_id"]
    assert ResearchBrief.model_validate(data) == brief


def test_check_quotes_ignores_link_groups_and_spacing_near_punctuation(
    brief,
) -> None:
    from northgtm_gtm import check_quotes

    # How the fetch tool writes "Read our <a>pricing</a> page" and "<b>6</b>,".
    page = (
        "Read our pricing (https://ledgerline.example/pricing) page. "
        "We have 6 , open SDR roles ."
    )
    pages = {"https://ledgerline.example/careers": [page]}
    for quote in ["Read our pricing page.", "We have 6, open SDR roles."]:
        result = check_quotes(_web_brief(brief, c1=quote), pages)
        assert result.claim("c1").quote_source_id == "s1", quote


def test_an_overlong_quote_is_shortened_in_its_note(brief) -> None:
    from northgtm_gtm import check_quotes

    result = check_quotes(_web_brief(brief, c1="y" * 5000), PAGES)
    note = next(u.note for u in result.unknowns if u.topic == "claim c1")
    assert len(note) < 400 and "\u2026" in note


def test_check_quotes_clears_a_quote_source_on_unsupported_claims(brief) -> None:
    from northgtm_gtm import check_quotes

    web = _web_brief(brief)
    c3 = web.claim("c3").model_copy(update={"quote_source_id": "s1"})
    claims = [c3 if c.id == "c3" else c for c in web.claims]
    result = check_quotes(web.model_copy(update={"claims": claims}), PAGES)
    assert result.claim("c3").quote_source_id is None
