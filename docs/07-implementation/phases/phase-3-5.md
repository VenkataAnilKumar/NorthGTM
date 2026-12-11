# Phase 3.5 plan: quoted claims

Status: Requirements written 2026-12-11, waiting for owner approval · Updated: 2026-12-11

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

| ID  | Requirement                                                                                                                                                                                                                                        |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q-1 | Every claim and every signal carries a quote: text copied from one of the pages it cites, 20 to 300 characters.                                                                                                                                    |
| Q-2 | During the run, NorthGTM keeps the text it returned to the agent for each opened page, in memory only. Pages are still not saved (issue 20 stays open).                                                                                            |
| Q-3 | After research, NorthGTM checks each quote against the text of the pages the item cites. A quote matches when it appears in one of them after both are lower-cased, with runs of whitespace made one space and curly quotes and dashes made plain. |
| Q-4 | A claim whose quote is missing or matches none of its cited pages loses its sources, so it is unsupported, and an unknown says why, as for a cited page that wasn't opened. A draft that uses it fails **Claims cited**.                           |
| Q-5 | A signal whose quote is missing or doesn't match is removed and recorded as an unknown, as for a signal with no opened source.                                                                                                                     |
| Q-6 | The quote is stored with the claim or signal, along with the source it matched.                                                                                                                                                                    |
| Q-7 | The check runs in `libs/gtm` with no model call and no new dependency, so it gives the same result for the same brief and pages every time.                                                                                                        |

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

### Questions for the owner

1. **Small models may lose most claims.** A 3B model that paraphrases instead
   of copying gets many claims marked unsupported, so its drafts fail
   **Claims cited** more often. The requirements accept that: fewer claims
   that are on the page beat more that aren't. Do you agree?
2. **Quote length.** 20 to 300 characters is long enough to be specific and
   short enough for a small context. Keep it?
