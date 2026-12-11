# ADR 0004: Quoted claims

- **Status:** Accepted (2026-12-11)
- **Date:** 2026-12-11
- **Deciders:** project owner
- **Scope:** where the text of opened pages is kept during a run, how a quote
  is checked, and how quotes are stored

## Context

[Phase 3.5](../07-implementation/phases/phase-3-5.md) makes a claim or signal
count only when its quote appears on a page it cites. After research the Brain
already runs `restrict_to_opened_sources` in `libs/gtm/evidence.py`, through
the runner's `verify_brief` hook, with the URLs `OpenedUrls` recorded. The
page text the tools returned is not kept: `fetch_page`, the browser tool and
the homepage step return a string to the agent and record only the URLs.

## Decision

### 1. Opened pages keep their text for the run

`OpenedUrls.add(url, text)` records the exact string the tool returned to the
agent (the `URL:` line, title, text and links, already cut to the page's
character limit), under the requested and the final URL. `OpenedUrls.pages`
returns each URL, normalized with `normalize_url` as the opened-pages check
does, with every text returned for it: a page opened twice, say with
`fetch_url` and then the browser, keeps both texts, and a quote may match
either. It lives in memory for the run and is dropped
with it; nothing is written to disk. Checking against what the agent was
shown, not the full page, means a quote from text the agent never saw can't
pass.

### 2. The check is a pure function in `libs/gtm`

`check_quotes(brief, pages)` in `libs/gtm/evidence.py` runs after
`restrict_to_opened_sources`, in the same `verify_brief` hook:

- For each claim, it looks up the pages of the sources the claim still cites,
  by `normalize_url(source.url)`, and checks the quote against each, in
  citation order.
- Matching: both strings get Unicode NFKC normalization (non-breaking spaces,
  ligatures and full-width forms become plain), are lower-cased, have curly
  quotes made straight and en and em dashes made `-`, lose every `http://` or
  `https://` address, and have runs of whitespace made one space. Then the
  quote must be a substring of the page. A quote outside 20 to 300
  characters after this doesn't match.
- Addresses are removed because page text includes its links: without that,
  a quote made of a link (`https://example.com/pricing`) would always match
  and say nothing about the claim.
- On a match, `quote_source_id` is set to the first source it matched.
- No match, or no quote: the claim's `source_ids` are emptied and an unknown
  is added (the design's wording). A signal is removed and an unknown added.
- Sources that no claim or signal cites any more stay in the brief, as today.

No model call, no new dependency; the same brief and pages always give the
same result.

### 3. Models

- `Claim` and `Signal` gain `quote: str | None = None` and
  `quote_source_id: str | None = None`. Both are optional so briefs from
  earlier runs still load (Q-10). The schema the model sees describes
  `quote_source_id` as set by NorthGTM; the check overwrites it either way.
- No length limit in the model's schema: a quote out of range would otherwise
  fail the whole brief's validation and the run. The check handles it instead.
- The `research-brief` and `signal` contract schemas regenerate;
  `types.ts` in `src/features/gtm` adds the two fields.

### 4. Prompt and playbook

`PROMPT_VERSION` becomes `"5"`; the research prompt asks for `quote` on each
claim and signal, copied word for word, one sentence or less, and says run
inputs and Space settings aren't facts about the account. `account-outreach`
moves to v4.

A quote costs output tokens: at about 30 tokens for a one-sentence quote, 8
claims and 10 signals add about 540 tokens to a local model's 2,048-token
answer. Asking for one sentence, while the check accepts up to 300
characters, keeps that down; the formatting retry (Phase 3) covers a brief
that still runs long.

### 5. UI

`BriefView` passes each claim's and signal's `quote` and `quote_source_id` to
the source list, which renders the quote under the matched source (design
section).

## Options rejected

- **A model judge per claim:** a call per claim, results vary by model, and
  the judge can be wrong in the same ways.
- **Word-overlap score:** a threshold is arbitrary, and a claim that reuses
  the page's words in a false sentence still passes.
- **Checking against the full fetched page:** the agent saw only the first
  12,000 characters (3,000 for local models); a quote from beyond that can't
  have come from the page.
- **Saving page text with the run:** would make the check repeatable later,
  but stores third-party pages on disk; issue 20 tracks that decision.

## Risks

- A model that copies text the page renders differently (a list turned into a
  sentence) fails to match. Whitespace and quote normalization cover the
  common cases; the rest become unsupported, which the owner accepted.
- A short generic quote ("Contact us today") can match while the claim says
  something else. The 20-character floor and the reviewer remain the guard.
- A claim can quote words that are on the page and still restate the Space's
  settings, if the page happens to use the same words ("B2B software
  companies"). The check proves the quote is on the page, not that the claim
  follows from it (out of scope, Q-12).
- Longer briefs hit the local token cap more often; measured in the test
  stage.
