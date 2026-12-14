# ADR 0005: More playbooks

- **Status:** Proposed, reviewed 2026-12-14
- **Date:** 2026-12-14
- **Deciders:** project owner
- **Scope:** how the runner runs writing steps other than one email draft,
  how their outputs are stored, checked, reviewed and exported, and how the
  app lists and starts playbooks. Plan:
  [Phase 4](../07-implementation/phases/phase-4.md).

## Context

`run_playbook` in `libs/gtm/runner.py` accepts only a `research_brief` step
followed by a `draft` step, needs a `Contact`, and checks that the brief is
about `contact.account_id`. A run stores one `PlaybookRun` as JSON in
`playbook_runs.result_json`; its review item stores a `ReviewItem` whose
`action` is `send_email` or `send_linkedin`. Accounts, Home and the account
page find runs through `$.inputs.company_domain`. The Brain's fetch tool may
put only `company_domain` in a URL (`PUBLIC_INPUTS`). Local models answer in
at most 2,048 tokens. `python-pptx` is already a backend dependency.

## Decision

### 1. One research step, one writing step, four kinds

- `OutputKind` gains `sequence`, `battlecard` and `launch_kit`. A playbook is
  still a `research_brief` step followed by one writing step; `run_playbook`
  refuses any other shape before running, as today (P-1).
- `run_playbook` runs research, then calls the writer for the writing step's
  kind. The research prompt takes the run's target id in place of
  `contact.account_id` (the only place it reads the contact); for
  `account-outreach` the prompt text stays identical, which a test compares
  byte for byte (P-4). `verify_brief` doesn't change.
- `contact` becomes optional. It is required for `draft` and `sequence` and
  refused for the other two (P-2).
- The brief must be about the run's target: `contact.account_id` for `draft`
  and `sequence`, the normalized `competitor_domain` for a battlecard, and
  the launch page's host for a launch kit.
- `run_playbook` takes `offer: str` from the Space for battlecards. The
  battlecard stores that text as `offer`, and its quotes are checked against
  the stored copy, so a later Offer edit doesn't change a pending battlecard
  and a recheck gives the same result. With an empty Offer the prompt asks for
  no positioning or objections, the schema shown leaves them out, and any the
  model returns are dropped; the UI shows the P-10 notice when `offer` is
  empty.
- Each writer has its own prompt version, recorded in provenance with the
  playbook version (P-3). The draft prompt stays version `5`.

### 2. Models and checks in `libs/gtm/content.py`

A new module holds the three output models and their checks, as pure
functions like `check_draft`:

| Kind         | Model                                                                                                                                                                                                                    | Checks                                                                                                                                                                                                                                                               |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sequence`   | `Sequence`: 3 `Draft`s, each with `day` 1, 4 or 8                                                                                                                                                                        | `check_draft` on each email; `adds_a_claim` on emails 2 and 3 (P-6)                                                                                                                                                                                                  |
| `battlecard` | `Battlecard`: claim ids for **Overview**, **Products and pricing** and **Who they sell to**; `positioning` points (`text`, `claim_ids`, `offer_quote`); `objections` (`objection`, `answer`, `claim_ids`, `offer_quote`) | `claims_cited` (ids exist and are supported; each `offer_quote` is in the Offer, matched with `normalize_quote_text`), `no_banned_phrases`, `length` (at most 3 positioning points and 3 objections; 60 words per point, objection and answer together) (P-10, P-11) |
| `launch_kit` | `LaunchKit`: `email` (subject, body, claim ids), `one_pager` (title, paragraphs with claim ids), `slides` (5 to 8, each a title and up to 4 bullets with claim ids)                                                      | `claims_cited` per paragraph and bullet and on the email, `no_banned_phrases` (titles included), `length` (Space word limit, 400 words, 15 words per bullet, 4 bullets per slide, 5 to 8 slides) (P-13, P-14)                                                        |

- **Recent changes** is the brief's signals, not a model choice, so the model
  can't add or drop one.
- `CheckResult` gains an optional `part` (for example `day_4`, `slide_3`,
  `point_2`). Stored checks without it load as before. The UI prefixes the
  part's label (P-7).
- The model sees the brief's supported claim ids only, as the draft prompt
  does now.

### 3. Model calls

- `sequence` and `battlecard` are one model call each. Measured with the
  qwen2.5 tokenizer on JSON written at every limit: a sequence is 555 tokens,
  a battlecard with 3 positioning points and 3 objections 845. Both fit the
  2,048-token limit.
- `launch_kit` is three calls, one per piece, with the same agent and
  instructions (P-25). Measured the same way: the email is 138 tokens, the
  400-word one-pager 579, and 8 slides of 4 bullets of 15 words 1,609. At
  the first limits (5 bullets of 20 words) the slides were 2,161, over the
  limit, so P-13 now allows 4 bullets of at most 15 words. It makes three calls with hosted models too, so both
  behave the same.
- Every call keeps today's one retry when an answer hits the limit.

### 4. Review

- `ActionKind` gains `use_content` for battlecards and launch kits. A
  sequence is `send_email`. `subject_id` is the output's id.
- `PlaybookRun` gains optional `sequence`, `battlecard` and `launch_kit`
  fields; exactly one output field is set on a completed run. Stored runs
  load unchanged.
- `recheck_draft` becomes `recheck_output`: when the send policy changes, the
  checks of a pending item of any kind are run again, as for drafts today.
  The store's two recheck paths (`finish_run` and the policy-change recheck)
  now skip a run without a contact only for `draft` and `sequence`, and no
  longer skip a run whose output isn't a draft.

### 5. Brain

- `PUBLIC_INPUTS` becomes `company_domain`, `competitor_domain` and
  `launch_url` (P-24). The homepage step opens the run's target: the
  company's or competitor's homepage, or the launch URL exactly.
- `StartRunRequest.contact` becomes optional; the service passes the Space's
  Offer to battlecard runs.
- `GET /gtm/playbook-runs` gains a `playbook_id` filter (P-22).
- `ReviewItemView` (the `GET /gtm/review-items` response) gains `sequence`,
  `battlecard` and `launch_kit` beside `draft` and `brief` (P-16).
- `GET /gtm/review-items/{id}/export?format=md|pptx` returns the file for an
  approved battlecard (`md`) or launch kit (`pptx`), and 409 otherwise
  (P-15, P-17). `backend/app/gtm/exports.py` builds both: the Markdown as a
  string, the deck with python-pptx's default template, one title and content
  slide per slide, then a **Sources** slide. File names use the domain or
  host, kept to `a-z`, `0-9`, `.` and `-`, and the decision date, so nothing
  the model wrote reaches the name. In the Markdown, model text has Markdown
  characters escaped, and links are only the brief's opened `http` and
  `https` sources, so a claim can't add a link.
- Accounts and Home already select runs by `$.inputs.company_domain`, so
  battlecard and launch-kit runs stay out of them with no change (P-22).

### 6. Contracts and app

- `libs/contracts` gains schemas for the three models; the playbook, run and
  review-item schemas regenerate. `src/features/gtm/types.ts` and its
  `WIRE_KEYS` test follow them.
- The app decides **Start** from the same function that builds a run's
  `search` and `browser` settings, so the Playbooks view and the Brain agree
  on what is provided (P-20).
- Run notices (`runNotifications.ts`) find their account through
  `company_domain`, so battlecard and launch-kit runs would get none. A
  finished run of those kinds gets the same notice, opening its run page.
- New views: Playbooks, playbook page, **Start playbook** dialog, run page,
  and output views for sequences, battlecards and launch kits. **Copy** builds
  text in the app for drafts, sequences and launch-kit pieces; a battlecard's
  **Copy** uses the same Markdown as its download.

## Options rejected

- **A general step graph** (any number of steps, any order): Phase 4 needs
  one research and one writing step; the rest is out of scope.
- **The model writing battlecard section text:** text in the first four
  sections would be new statements to check. Listing claim ids shows the
  checked claims themselves.
- **One call for the launch kit:** with claim ids on every paragraph and
  bullet it would pass the 2,048-token limit.
- **A model-built deck** (the Session `pptx_toolkit`): the deck must be the
  approved slides and nothing else.

## Risks

- A small model may put claims in the wrong battlecard section or write
  weak objections. Checks catch unsupported claims and invented Offer text,
  not a poor grouping; the reviewer decides.
- An Offer quote can be accurate and still be paired with the wrong
  competitor claim.
- Three launch-kit calls take about three times as long as one draft with a
  local model.
