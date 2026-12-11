# Phase 3.5 plan: quoted claims

Status: Requirements approved 2026-12-11; design approved 2026-12-11; architecture approved 2026-12-11 with the Q-3 change; built, tested and reviewed 2026-12-11; accepted by the owner 2026-12-11 · Updated: 2026-12-11

Phase 3.5 closes the open part of FR-2 in the [PRD](../../04-specs/prd.md)
("excerpt check") and [issue 63](../review-log.md#open-issues). It comes
before Phase 4 because every later playbook relies on cited claims. It follows
the [six stages](../phase-process.md).

## 1. Requirements

Today a claim is **Supported** when it cites a page the agent opened. Nothing
checks that the page says it. In Phase 3 testing, qwen2.5 3B wrote briefs
whose claims restated the Space's target companies and the run's persona as
facts about the account, and invented signals from the same inputs. Each
cited the homepage, so every draft check passed.

### Quotes

| ID  | Requirement                                                                                                                                                                                                                                                                                                         |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q-1 | Every claim and every signal carries a quote: text copied from one of the pages it cites, 20 to 300 characters.                                                                                                                                                                                                     |
| Q-2 | During the run, NorthGTM keeps the text it returned to the agent for each opened page, in memory only. Pages are still not saved (issue 20 stays open).                                                                                                                                                             |
| Q-3 | After research, NorthGTM checks each quote against the text of the pages the item cites, as the agent was shown them. A quote matches when it appears in one of them after both are normalized: Unicode NFKC, lower case, straight quotes, plain dashes, web addresses removed and whitespace collapsed (ADR 0004). |
| Q-4 | A claim whose quote is missing or matches none of its cited pages loses its sources, so it is unsupported, and an unknown says why, as for a cited page that wasn't opened. A draft that uses it fails **Claims cited**.                                                                                            |
| Q-5 | A signal whose quote is missing or doesn't match is removed and recorded as an unknown, as for a signal with no opened source.                                                                                                                                                                                      |
| Q-6 | The quote is stored with the claim or signal, along with the source it matched.                                                                                                                                                                                                                                     |
| Q-7 | The check runs in `libs/gtm` with no model call and no new dependency, so it gives the same result for the same brief and pages every time.                                                                                                                                                                         |

### Prompts and playbook

| ID   | Requirement                                                                                                                                                     |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q-8  | The research prompt asks for an exact quote for each claim and signal, and says that the run's inputs and the Space's settings are not facts about the account. |
| Q-9  | `PROMPT_VERSION` and `account-outreach` move to new versions, recorded in each run's provenance.                                                                |
| Q-10 | Briefs from earlier runs, which have no quotes, still load and show as they did; the check applies to new runs only.                                            |

### Review

| ID   | Requirement                                                                                                                                                                                           |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q-11 | The account page shows each claim's and signal's quote under it, with the source it came from.                                                                                                        |
| Q-12 | **Supported** means the claim cites a page the agent opened and its quote appears on that page. The glossary, PRD and guides say so, and still say it isn't proof the page means what the claim says. |

### Not in Phase 3.5

- Checking that a claim follows from its quote. A model judge would cost a
  call per claim and could be wrong; a person still reviews.
- Saving pages or quotes beyond the brief (issue 20).
- Quotes for draft sentences; drafts keep citing claims.

### Exit criteria

- Unit tests cover matching, missing quotes, quotes from an uncited page,
  and briefs from earlier runs.
- Replaying the Phase 3 posthog.com brief against a copy of its homepage
  text, saved as a test fixture, leaves
  the claims that restate the Space's target companies or the persona
  unsupported, and removes the invented signals.
- One run with qwen2.5 3B and one with a scripted model complete; with the
  3B model, every claim left supported has a quote found on its page.
- Every claim in the scripted run keeps its sources.

### Owner decisions (2026-12-11)

- Small models may lose most claims: accepted. Fewer claims that are on the
  page beat more that aren't.
- Quotes are 20 to 300 characters.

## 2. Design

Read before writing: [`docs/design-system/design.md`](../../design-system/design.md)
and the [terminology contract](../../product-terminology.md). Phase 3.5 adds
no primitive, token or exception, and changes one surface: the brief, shown on
the account page and in **Review** by the shared `BriefView`. **Bold** words
are exact UI copy; every new key also goes into the other 10 locales.

### Claims and signals (Q-6, Q-11)

- A claim keeps its tag (**Supported** or **No source**) and text. Under it,
  the cited sources list as today.
- The quote shows under the source it matched, inside that source's list
  item, after the link and retrieval time: a `blockquote` element holding
  `DsText role="base"` in `text-ds-ink-muted-default`. Its text is
  **“{{quote}}”**, from the new key `gtm-quote`, so each locale uses its own
  quotation marks (German „…“, French « … »).
- A source the claim cites but the quote didn't come from shows without a
  quote.
- A signal shows its quote the same way, under its matched source.
- The quote wraps; at 300 characters it takes about 3 lines at 1440 px and
  about 8 at 200% zoom. It is never truncated, so nothing needs a tooltip.
- A claim whose quote didn't match has no sources, so it shows **No source**
  and no quote, as a claim citing an unopened page does today.

### Unknowns (Q-4, Q-5)

The Brain writes the note, in English like the existing source notes. Each
note names the item and shows what the model wrote, so the reviewer sees what
was rejected:

| Case                                  | Topic         | Note                                                                           |
| ------------------------------------- | ------------- | ------------------------------------------------------------------------------ |
| Claim with no quote                   | `claim {id}`  | `{text}: no quote from a cited page, so it is unsupported`                     |
| Claim whose quote isn't on its pages  | `claim {id}`  | `{text}: the quote “{quote}” isn't on any page it cites, so it is unsupported` |
| Claim whose quote is the wrong length | `claim {id}`  | `{text}: the quote “{quote}” isn't 20 to 300 characters, so it is unsupported` |
| Signal with no quote, or not on pages | `signal {id}` | `{summary}: …, so it was removed` (the same two reasons)                       |

### Briefs from earlier runs (Q-10)

A brief without quotes renders exactly as today: no quote lines, no new
unknowns.

### Copy changes elsewhere (Q-12)

- Glossary, PRD FR-2 and the research guide define **Supported** as: cites a
  page the agent opened, and its quote appears on that page. They keep the
  line that this isn't proof the page means what the claim says.
- No new control, button, state or setting.

### States checked in the test stage

The brief with quotes in light and dark themes, at 200% zoom, by keyboard
(the quote isn't focusable; links stay in tab order), in German, and with a
300-character quote; a brief from an earlier run; and a claim that lost its
sources to the check.

## 3. Architecture

Recorded in [ADR 0004](../../architecture/0004-quoted-claims.md), with the
options rejected.

| Part                       | Where                                                                                  | Requirements    |
| -------------------------- | -------------------------------------------------------------------------------------- | --------------- |
| Page text kept for the run | `OpenedUrls` in `backend/app/gtm/fetch_tool.py`; the fetch, browser and homepage steps | Q-2             |
| Quote check                | `check_quotes` in `libs/gtm/evidence.py`, run in `verify_brief`                        | Q-1, Q-3 to Q-7 |
| Claim and signal fields    | `quote`, `quote_source_id` in `libs/gtm`; contract schemas; `types.ts`                 | Q-6, Q-10       |
| Prompt and playbook        | `runner.py` (`PROMPT_VERSION` 5), `account-outreach` v4                                | Q-8, Q-9        |
| UI                         | `BriefView` in `src/features/gtm/components/Evidence.tsx`                              | Q-11            |

- No new dependency. Nothing new is written to disk.
- The check runs only on new runs, inside the run; stored briefs aren't
  checked again.

**Requirement change, approved 2026-12-11 with the architecture:** Q-3 first said
only lower case, whitespace, quotes and dashes. The review added NFKC and
removing web addresses, so a quote can't pass by copying a link.

## 4. Implementation

Built 2026-12-11 on `claude/happy-hawking-in70cq` (f7723d9, docs d7c49be):
`check_quotes` and the quote fields in `libs/gtm`, page text kept by
`OpenedUrls` in the Brain, the quote under its source in `BriefView`, the
`gtm-quote` key in 11 locales, prompt version 5 and `account-outreach` v4.

## 5. Test

Run 2026-12-11 in this container: Electron on a virtual display, Ollama on
CPU with qwen2.5 3B.

### Exit criteria results

| Criterion                                                                                     | Result | Evidence                                                                                                                                                                                                                                                                                                      |
| --------------------------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit tests cover matching, missing quotes, uncited pages and earlier briefs                   | Passed | 13 tests in `test_evidence.py`; page text checked in `test_fetch_tool.py` (2) and `test_browser_tool.py` (1); a blocked approval in `test_service.py`; 2 in `AccountDetail.test.tsx`.                                                                                                                         |
| The Phase 3 posthog.com brief, replayed, keeps no restated claim or signal                    | Passed | `test_quote_replay.py`: the brief as written keeps no claim or signal; quoting the Space's target companies or persona keeps none; a quote the homepage contains keeps its claim. The fixture is the page's visible text, cut to 3,000 characters.                                                            |
| A 3B run and a scripted run complete; every 3B claim left supported has its quote on its page | Passed | sentry.io with qwen2.5 3B completed in 1,141 s. It cited 13 source entries with no web address instead of the homepage, so all were removed and no claim was left supported; its quotes were menu links that would also fail. **Claims cited** failed, so Approve is blocked. Scripted: the end-to-end tests. |
| Every claim in the scripted run keeps its sources                                             | Passed | `test_opened_source_run_is_reviewable_and_decisions_are_final` and `test_a_playbook_requiring_search_and_browser_runs_end_to_end`: every check passes.                                                                                                                                                        |

### States

| State                                    | Result      | Notes                                                       |
| ---------------------------------------- | ----------- | ----------------------------------------------------------- |
| Light and dark themes, 100%              | Passed      | Quote under its matched source only; muted text.            |
| 200% zoom with a 284-character quote     | Passed      | Wraps to 6 lines; nothing cut off.                          |
| Keyboard                                 | Passed      | Tab reaches only the source links; no quote takes focus.    |
| German                                   | Passed      | „…“ quotation marks.                                        |
| Brief from an earlier run                | Passed      | posthog.com brief shows no quotes.                          |
| Claim that lost its sources to the check | Passed      | **No source**, no quote, and the reason under **Unknowns**. |
| Screen reader                            | Not checked |                                                             |

The test brief was added to this container's local data for the checks and
removed afterwards.

### Automated checks

- Libraries: 184 passed, 1 skipped; ruff, import contracts and the 10
  contract schemas pass.
- Brain: GTM and scripted end-to-end tests, 268 passed, 2 skipped; ruff
  passes on the changed files.
- Frontend: 341 GTM tests; type check, ESLint on the changed files, import
  boundaries, i18n parity and design tokens pass.

### Found in testing

- Not fixed, logged as issue 74: page reading keeps the first 400,000 bytes
  of HTML. posthog.com's homepage is 1.8 MB with scripts first, so research
  read an empty page there; that is how the Phase 3 brief came to be made up.
- Still open (issue 63): the 3B draft said "check out our Metrics, Uptime
  Monitoring…", Sentry's products, as the seller's. **Claims cited** failed,
  so it can't be approved.

## 6. Review

Code review at medium found 6 issues, all fixed; see the
[review log](../review-log.md#2026-12-11-phase-35-quoted-claims). The
"wrong length" note was added to the design's unknowns table in review, and a
quote in a note is cut at 300 characters.
