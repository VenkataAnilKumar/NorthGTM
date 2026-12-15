# Phase 4 plan: more playbooks

Status: Requirements approved 2026-12-11; design approved 2026-12-14; architecture approved 2026-12-14 with the P-11 and P-13 changes; implementation in progress

Phase 4 adds three playbooks, a Playbooks view, and a runner that can run
them. It covers [US-17, US-18 and US-19](../../04-specs/user-stories.md#playbooks)
and the Phase 4 section of the [roadmap](../roadmap.md). It follows the
[six stages](../phase-process.md).

## 1. Requirements

Today the runner refuses any playbook that isn't a research step followed by
one email draft (`run_playbook` in `libs/gtm/runner.py`), every run needs a
contact, and the UI starts only `account-outreach`
(`ACCOUNT_OUTREACH_PLAYBOOK_ID`), from **Research account**.

### Owner decisions (2026-12-11)

- Build all three playbooks: competitive battlecard, outbound sequence and
  launch kit.
- In a battlecard, your side comes from the Space's **Offer**, shown as
  **From your Space settings**, never as a claim. Only statements about the
  competitor are claims.
- An outbound sequence goes to **Review** as one item holding all its emails.
- The launch kit is an announcement email, a one-pager and a slide deck saved
  as `.pptx`, with no images.
- The battlecard and launch kit go to **Review**. After approval you can copy
  their text or download them as files. Nothing is sent or shared.

### Runner

| ID   | Requirement                                                                                                                                                                                                                                                                                                                                               | Source     |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| P-1  | The runner runs a research step followed by one writing step. The writing step's output kind decides its output model, its checks and its **Review** action: `draft` (today), and the new kinds `sequence`, `battlecard` and `launch_kit`. Other shapes are refused before the run.                                                                       | US-17      |
| P-2  | A contact is required only when the writing step writes to a person (`draft`, `sequence`). Battlecard and launch kit runs have none.                                                                                                                                                                                                                      | US-19      |
| P-3  | Every writing step uses only claims from the run's brief, after the opened-pages and quote checks (Phase 3.5). Each output records the claim ids it uses, and the playbook and prompt versions, as drafts do.                                                                                                                                             | FR-2       |
| P-4  | `account-outreach` keeps working unchanged: same inputs, prompts, checks and stored runs.                                                                                                                                                                                                                                                                 | Regression |
| P-24 | The input that names the page to research (`company_domain`, `competitor_domain`, `launch_url`) is public: the fetch tool may open it, and research opens it first, as it opens the homepage today. Every other input stays private, so it is never put in a URL or a search. A launch page on a private or local address is refused like any other page. | Phase 3    |
| P-25 | With a local model, each model answer stays under the 2,048-token limit: the launch kit's writing step writes the email, the one-pager and the slides in 3 separate model calls. An answer that still hits the limit is retried once, as today.                                                                                                           | Phase 2    |

### Outbound sequence (`outbound-sequence`)

| ID  | Requirement                                                                                                                                                                                                                          | Source  |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------- |
| P-5 | Inputs as `account-outreach` (`company_domain`, `persona`, `angle`). It researches the account, then writes 3 emails labelled **Day 1**, **Day 4** and **Day 8**. The labels are advice for when to send them; nothing is scheduled. | Roadmap |
| P-6 | Each email runs the five draft checks against the Space's send policy. Emails 2 and 3 also run **Adds a claim**, which fails when the email uses no claim the earlier emails didn't.                                                 | FR-2    |
| P-7 | One **Review** item holds the sequence. **Approve** is blocked while any email fails a check; approving or rejecting decides all 3.                                                                                                  | Owner   |

### Competitive battlecard (`competitive-battlecard`)

| ID   | Requirement                                                                                                                                                                                                                                                                                                                                                              | Source |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------ |
| P-8  | Inputs: `competitor_domain` (required) and `persona`, the buyer it is for (optional). It researches the competitor's own pages, and search results when search is set up.                                                                                                                                                                                                | US-19  |
| P-9  | Sections, in order: **Overview**, **Products and pricing**, **Who they sell to**, **Recent changes**, **How we position against them**, **Objections and answers**. The first four hold only claims and signals, each with its sources and quote.                                                                                                                        | US-19  |
| P-10 | Each point in the last two sections names the competitor claim ids it answers and quotes your Space's **Offer** word for word, matched as Phase 3.5 matches quotes. A point whose Offer quote isn't in the Offer fails **Claims cited**. The quote is shown under **From your Space settings**. A Space with no Offer gets neither section, and the battlecard says why. | Owner  |
| P-11 | Checks: **Claims cited** (every point references supported claims), **No banned phrases**, and **Length** (at most 3 positioning points and 3 objections, each point at most 60 words; the counts added 2026-12-14). A failing check blocks **Approve**.                                                                                                                 | FR-2   |

### Launch kit (`launch-kit`)

| ID   | Requirement                                                                                                                                                                                                                                                                                                                                                                                                                           | Source |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| P-12 | Inputs: `launch_url` (required) and `persona`, the audience (optional). Research is told to open the launch page and pages on the same site; it has no search.                                                                                                                                                                                                                                                                        | Owner  |
| P-13 | Outputs: an announcement email (subject and body, the Space's word limit), a one-pager (a title and paragraphs, at most 400 words) and 5 to 8 slides (a title and at most 4 bullets of at most 15 words each; changed 2026-12-14 from 5 bullets of 20 words, which measured 2,161 tokens, over the local limit). The email records its claim ids as a draft does; each paragraph and each bullet records its own. Titles record none. | Owner  |
| P-14 | Checks: **Claims cited** (every paragraph and bullet references supported claims), **No banned phrases** (titles included) and **Length** on all three pieces. A failing check blocks **Approve**.                                                                                                                                                                                                                                    | FR-2   |
| P-15 | The `.pptx` is built by NorthGTM from the approved slides, not by the model, with a last slide listing every cited source's title and URL.                                                                                                                                                                                                                                                                                            | Owner  |

### Review and export

| ID   | Requirement                                                                                                                                                                                                                              | Source |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| P-16 | **Review** lists all four kinds. Each item shows its output, its checks and the brief under **Evidence**, as drafts do today, and records who decided and when.                                                                          | US-19  |
| P-17 | After approval: **Copy** puts the text of a draft, a sequence, a battlecard or a launch-kit piece on the clipboard; **Download** saves a battlecard as `.md` and launch-kit slides as `.pptx`. Rejected and pending items offer neither. | Owner  |
| P-18 | Nothing is sent, published or shared by NorthGTM. Approval records the reviewer's typed name, as today.                                                                                                                                  | Rule   |

### Playbooks view

| ID   | Requirement                                                                                                                                                                                                                                                                                                                | Source |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| P-19 | A **Playbooks** item in the GTM sidebar opens a view built from `GET /gtm/playbooks`: each playbook's name, description, inputs and outputs.                                                                                                                                                                               | US-18  |
| P-20 | Every playbook is listed. One whose `requires` the app can't provide shows why (for example "Needs web search") instead of **Start**. Search counts as provided when it is set up; the browser, in the desktop app.                                                                                                        | US-18  |
| P-21 | **Start** opens a form built from the playbook's inputs (text, number, choice, list), with required fields marked and Space values filled in where the input names match (`persona`, `angle`).                                                                                                                             | US-18  |
| P-22 | Each playbook lists its runs in the current Space, newest first, with state; a run opens a page showing its output and evidence. Battlecard and launch-kit runs don't appear on **Accounts** or in Home's **Researching** and **Recent accounts**; their review items appear in **Needs review** and the **Review** count. | US-18  |
| P-23 | **Research account** and the account page keep starting `account-outreach`, and also offer **Outbound sequence** for the same account.                                                                                                                                                                                     | US-18  |

### Not in Phase 4

- Images, and any file other than `.md` and `.pptx`.
- Playbooks with more than one research step or more than one writing step.
- Scheduling or sending sequence emails (Phase 5).
- Refreshing a battlecard automatically.

### Exit criteria

- Each new playbook runs end to end with a scripted model in the Brain's
  end-to-end tests, and every output's statements reference supported claims.
- One live run of each with qwen2.5 3B in this container completes or fails
  with a stated reason, and the result is recorded. US-19's "runs end to end
  with a local model" is met only if the battlecard run completes; otherwise
  it stays open for a 7B run on a real machine, like Phase 3's search check.
- The `.pptx` from an approved launch kit opens with `python-pptx` and has the
  slides and the sources slide.
- The Playbooks view lists the 4 playbooks and starts each from its form, in
  light and dark themes, at 200% zoom, by keyboard, and in German.
- `account-outreach` tests pass unchanged.

## 2. Design

Follows the [design system](../../design-system/design.md) and
[product terminology](../../product-terminology.md). It reuses `ContentHeader`,
`Card`, `Table`, `Dialog`, `DialogContent`, `Input`, `Textarea`, `Select`,
`Button`, `Tag`, `Alert`, `DsText` and `DsIcon`, and the GTM parts `BriefView`,
`DraftView`, `CheckList`, `CitedSources`, `SignalItem`, `RunStatusTag` and
`ReviewStatusTag`. It adds no tokens, primitives or exceptions. Every string
below is new English copy, translated into the 11 locales; existing keys keep
their text unless a row says it changes.

### GTM sidebar (P-19)

- **Playbooks** sits between **Accounts** and **Review**, with the `BookOpen`
  icon at the `main` recipe. It opens `/gtm?view=playbooks`.

### Playbooks view (P-19, P-20)

- Header: **Playbooks**. Description: "Each playbook researches from pages it
  opens, then writes something for Review. Nothing is sent."
- One `Card` per playbook, in file order:
  - its name as an `h2` (`title` role) and its description (`base`, muted);
  - "Inputs: {labels}", optional ones followed by "(optional)"
    (existing key), and "Produces: {outputs}", both `meta`;
  - output names: **Research brief**, **Draft**, **Email sequence**,
    **Battlecard**, **Launch kit**;
  - **Start** (`Button` secondary, `sm`) when it can run, or instead a muted
    `meta` line: "Needs web search. Set it up in Settings > Connectors > Web
    search." or "Needs the browser, which only the desktop app has.";
  - **Runs** (`Button` ghost, `sm`) opens the playbook page.
- Loading shows the Accounts skeleton. A failed load shows "Couldn't load
  playbooks: {message}" with **Try again**. No playbooks: "No playbooks found.
  Add a YAML file to content/playbooks."

### Playbook page (P-22)

- `/gtm?view=playbooks&playbook={id}`. **All playbooks** (`Button` ghost, `sm`)
  goes back; the name is the `h2`; **Start** sits in the header.
- Its runs in the current Space, newest first, in a `Table`: **Started**,
  **For** (the company website, competitor website or launch page),
  **State** (`RunStatusTag`) and **Review** (`ReviewStatusTag`, or "–" with
  hidden text "No review item"). A row's **For** cell is a link to the run.
- Draft and sequence runs link to the account page. Battlecard and launch kit
  runs link to the run page.
- No runs: "No runs yet." with **Start**.

### Start a playbook (P-21, P-23)

- **Account research and outreach draft** and **Outbound sequence** open the
  existing **Research account** dialog, which gains a **Playbook** `Select`
  as its first field with those two options; the default is the first.
  Choosing **Outbound sequence** changes the subtitle to "The agent reads the
  company’s public website and writes a cited brief and 3 emails. They go to
  Review. Nothing is sent." The account page's **Research account** opens the
  same dialog.
- Other playbooks open a **Start playbook** dialog (`DialogContent` `lg`):
  title is the playbook's name, subtitle its description. One field per
  input, in file order, labelled with the input's label, "(optional)" after
  optional ones: text as `Input`, number as `Input type="number"`, choice as
  `Select`, list as `Textarea` with the hint "One per line".
- Fields named `persona` and `angle` start with the Space's values.
- Footer: **Cancel** and **Start** (primary). **Start** stays enabled; a
  missing required field shows "Enter {label}." under it and focus moves to
  the first such field. A start error shows as the Research account dialog's
  does.
- After **Start**, the dialog closes and the run page opens.

### Run page (P-22)

- `/gtm?view=playbooks&playbook={id}&run={run_id}`, for battlecard and launch
  kit runs. **Back to {playbook name}** goes back. The `h2` is the
  competitor's domain or the launch page's host.
- While running, cancelled or failed it shows the account page's cards for
  those states, with their existing text.
- Done: the output (**Battlecard** or **Launch kit** as an `h3`), its
  **Checks**, **Open in Review**, then **Research brief** with `BriefView`.

### Email sequence (P-5 to P-7)

- Shown on the account page in place of **Draft**, under the heading
  **Email sequence**, and in **Review**.
- Three blocks, each with an `h4` **Day 1**, **Day 4** or **Day 8**, the
  subject, the body, "Claims used: {count}" (existing key) and that email's
  own `CheckList`.
- New check label: **Adds a claim**.
- Approve blocked text names the email: "Approval is blocked until these
  checks pass: Day 4: Adds a claim" (existing key, with "Day n: " before each
  check).

### Battlecard (P-8 to P-11)

- Six `h4` sections in the order P-9 gives.
- **Overview**, **Products and pricing** and **Who they sell to** list claims
  as the brief does, each with its sources and quote. **Recent changes**
  lists signals with `SignalItem`. An empty section says "Nothing found on
  the pages opened."
- **How we position against them**: each point is its text, then
  **From your Space settings** (`meta`) with the Offer quote as a
  `blockquote`, then **Based on** (`meta`) with the claims it answers, each
  with its sources.
- **Objections and answers**: each point shows **Objection** and **Answer**
  (`meta` labels) with their text, then the same two blocks.
- With no Offer, the last two sections are replaced by one `Alert`: "Add an
  Offer in this Space's GTM settings to get positioning and objections."

### Launch kit (P-12 to P-15)

- Three `h4` sections: **Announcement email** (as `DraftView`), **One-pager**
  (its title, then paragraphs) and **Slides** (an ordered list: "Slide
  {n}: {title}", then its bullets).
- Each piece shows "Claims used: {count}".

### Review (P-16 to P-18)

- Each card gains a kind `Tag` (`xs`, outline, neutral) after its title:
  **Draft**, **Email sequence**, **Battlecard** or **Launch kit**. The title
  is the account's domain, the competitor's domain or the launch page's host.
- Description changes to: "Drafts, sequences, battlecards and launch kits
  wait here for a person’s decision. Nothing is sent: approving records your
  decision only."
- Approved items show, as `Button` outline `sm` with `main` icons:
  - **Copy** (`Copy` icon) for a draft, a sequence (all 3 emails, each headed
    "Day n") and a battlecard (as Markdown);
  - **Copy email**, **Copy one-pager** and **Copy slides** for a launch kit;
  - **Download** (`Download` icon) for a battlecard (`.md`) and
    **Download slides** for a launch kit (`.pptx`).
- After a copy, the button reads **Copied** for 2 seconds and a polite live
  region says "Copied". A failed copy shows "Couldn't copy. Select the text and
  copy it instead." A failed download shows "Couldn't download: {message}".
- The "Nothing is sent" line changes to: "Nothing is sent. Approving records
  your decision; to send, copy the approved text into your own mail client."

### Files

- Battlecard `.md`, named `battlecard-{domain}-{yyyy-mm-dd}.md`: `#` the
  domain, a line "Approved by {name} on {date}", `##` per section, claims as
  list items each followed by its source links, Offer quotes as `>` quotes,
  and a closing **Sources** list of titles and URLs.
- Launch kit `.pptx`, named `launch-kit-{host}-{yyyy-mm-dd}.pptx`: one slide
  per approved slide, using python-pptx's default template and its title and
  content layout, then a **Sources** slide. No colours, logos or images are
  added.

### States checked in the test stage

Light and dark themes, 200% zoom, keyboard only (sidebar, cards, Start form,
Copy and Download), German, a playbook that needs search with search not set
up, a Space with no Offer, a 3-email sequence with one failing email, a
launch kit with 8 slides, and a run that failed.

## 3. Architecture

Recorded in [ADR 0005: more playbooks](../../architecture/0005-more-playbooks.md).

- **Runner:** one research step, then a writer chosen by the writing step's
  kind. Research is unchanged; `contact` is optional; the brief must be about
  the run's target (P-1 to P-4).
- **Models and checks:** `libs/gtm/content.py` holds `Sequence`,
  `Battlecard` and `LaunchKit` and their checks. Battlecard sections other
  than positioning and objections are lists of claim ids, and **Recent
  changes** is the brief's signals. `CheckResult` gains an optional `part`.
- **Model calls:** one each for sequences and battlecards; three for launch
  kits (P-25).
- **Review:** `ActionKind.use_content` for battlecards and launch kits;
  `PlaybookRun` gains one optional field per kind; policy changes recheck
  every pending kind.
- **Brain:** three public inputs (P-24); optional contact; Offer passed to
  battlecards; a `playbook_id` filter on runs; an export endpoint for approved
  battlecards (`.md`) and launch kits (`.pptx`, python-pptx, already a
  dependency).
- **App:** contracts regenerate; the Playbooks view uses the run request's
  own capability function; new views and dialogs as in the design.
- **Review of this architecture (2026-12-14):** the research prompt reads
  the contact only for the account id, so it takes the target id instead and
  a test keeps `account-outreach`'s prompt identical; battlecards store the
  Offer they were checked against; the store's rechecks stop skipping runs
  with no contact or no draft; `ReviewItemView` carries the new outputs;
  battlecard and launch-kit runs get run notices; exported Markdown escapes
  model text and links only opened sources.
- **Answer sizes, measured 2026-12-14** with the qwen2.5 tokenizer on JSON
  written at every limit: sequence 555 tokens, battlecard 845, launch email
  138, one-pager 579, slides 1,609 after the P-13 change (2,161 before). All
  fit the 2,048-token local limit.
- **Stored data:** no new table or column. New fields are optional JSON, so
  stored runs and review items load unchanged.
- **Build order:** libs (models, checks, runner), then the Brain (service,
  API, exports), then contracts and app types, then the UI. Each part lands
  with its tests.

## 4. Implementation

Built 2026-12-14 on `claude/happy-hawking-in70cq` in three parts, each with
its tests:

- **Libraries** (4492390): `content.py` has the sequence, battlecard and
  launch-kit models and checks, including **Adds a claim** and checks tagged
  with the piece they belong to; the runner writes each kind after the same
  research step. Three playbook files join `account-outreach.yaml`.
- **Brain** (910791f): the new inputs research may open, runs without a
  contact, the `playbook_id` filter, rechecks for every kind, and
  `GET /gtm/review-items/{id}/export` for approved battlecards (`.md`) and
  launch kits (`.pptx`).
- **App** (cfec5a6): the **Playbooks** view, playbook and run pages, **Start
  playbook**, the playbook choice in **Research account**, the sequence,
  battlecard and launch-kit views, kind tags, **Copy** and **Download** in
  **Review**, and run notices that open the run page. 65 strings in 11
  languages.

## 5. Test

Run 2026-12-14 in this container with qwen2.5 3B on CPU.

| Criterion                                                                                            | Result             | Evidence                                                                                                                                                                                 |
| ---------------------------------------------------------------------------------------------------- | ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Each new playbook runs end to end with a scripted model; every statement references supported claims | Passed             | `tests/e2e_scripted/test_gtm_playbooks.py`: sequence, battlecard and launch kit runs, each to a pending item and an export                                                               |
| Live battlecard with 3B completes (US-19)                                                            | Passed             | Run `403d18840ce4` on posthog.com: 5 min 16 s; 4 of 8 claims quote the homepage. The model quoted PostHog's own text as the Offer, so **Claims cited** failed and Approve stayed blocked |
| Live launch kit with 3B completes or fails with a stated reason                                      | Failed with reason | Run `a286cdc13b08` on posthog.com/changelog: research returned a brief that isn't valid after 17 min; the run page shows "Research didn't finish" and the step                           |
| Live outbound sequence with 3B completes or fails with a stated reason                               | Failed with reason | Run `647477beae66` on sentry.io: the same research failure after 19 min                                                                                                                  |
| An approved launch kit's `.pptx` opens with python-pptx with its slides and a Sources slide          | Passed             | `test_the_deck_has_the_slides_and_a_sources_slide`; live, a downloaded deck had 5 slides and **Sources**                                                                                 |
| The Playbooks view lists 4 playbooks and starts each from its form                                   | Passed             | Live in light and dark themes, at 200% zoom (720 × 450, no sideways scroll), by keyboard (Tab order, dialog focus, "Enter Competitor website.", focus back on Escape) and in German      |
| `account-outreach` tests pass unchanged                                                              | Passed             | Libraries 211 passed, 1 skipped; Brain GTM and scripted end-to-end 284 passed, 2 skipped; app GTM 371                                                                                    |

**Approve, Copy and Download** were checked live on two test fixtures: copies
of run `403d18840ce4` in the local test store whose points quote the real
Offer, with checks computed by the real code, because no 3B output passed.
Both approved; **Copy**, **Copy email**, **Copy one-pager** and **Copy slides**
put the expected text on the clipboard and showed **Copied**; **Download**
saved `battlecard-posthog.com-2026-12-14.md` and **Download slides**
`launch-kit-posthog.com-2026-12-14.pptx`.

**Found and fixed in testing:**

- A battlecard showed made-up Offer quotes under **From your Space
  settings**. It now shows **Not in your Offer** for a quote that isn't in
  the stored Offer (cb99ecc).
- Empty sections in the battlecard file had only a heading; they now say
  "Nothing found on the pages opened." (2e196ba).
- Starting an account playbook from **Playbooks** left the list unchanged; it
  now opens the account page, which shows the draft or sequence (4913ff3,
  then 5f247cb).
- An expired platform-server token stopped every call until sign-out (issue
  75, d3f7e63).

**Not checked:** a screen reader; a 3B sequence or launch kit that completes;
a 7B run; the full app test suite; playbook names and descriptions are
English in every language because they come from the playbook files.

## 6. Review

Code review of `d4da397..5f247cb` on 2026-12-14. Fixed in 5f247cb, each with
a test that fails without the fix:

| Finding                                                                                              | Fix                                              |
| ---------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| An account playbook started from **Playbooks** opened the run page, which can't show a draft         | Opens the account page                           |
| Run notices named battlecard and launch-kit runs with an empty name                                  | Named by their competitor website or launch page |
| After a Space switch, a playbook's run list showed the previous Space's runs until the new ones came | Shows loading until the new Space's runs arrive  |
| A launch-kit slide with no bullets passed **Claims cited**                                           | Fails, naming the slide                          |
| A launch-kit piece left `{{placeholder}}` text unchecked                                             | Each piece runs **Merge fields filled**          |
| Pending items with nothing to recheck were counted as rechecked                                      | Not counted                                      |
| An email address in exported Markdown became a mail link                                             | `@` is escaped                                   |
| **Copy** on a battlecard or launch kit blamed the clipboard when the export failed                   | Says "Couldn't copy: {message}"                  |

**Not fixed:** a launch kit records the model and prompt version of its slides
call only, though its three pieces come from three calls with the same model
and prompt version. Logged as issue 77.

**Checks after the fixes:** libraries 213 passed, 1 skipped; Brain GTM and
scripted end-to-end 286 passed, 2 skipped; app GTM and API 490 passed; type
check, ESLint on the changed files, translation parity, contract schemas,
ruff, Prettier and markdownlint pass.

**Not checked after the fixes:** the changed screens in the running app; the
full app test suite.
