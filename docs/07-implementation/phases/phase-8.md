# Phase 8 plan: Analyst role

Status: Requirements, design and architecture approved 2026-12-17; built, tested and reviewed 2026-12-17; accepted by the owner 2026-12-17 · Updated: 2026-12-17

Phase 8 adds the Analyst: a weekly pipeline digest built from a deals export,
where every figure traces to rows in the export (US-37), and an **Analyst**
role in Sessions. It follows the [six stages](../phase-process.md).

## 1. Requirements

Today NorthGTM works on accounts and contacts only; it reads no deals. A
founder or RevOps lead who wants to know what changed in the pipeline this
week exports deals from the CRM and compares spreadsheets by hand. Phase 8
reads a deals export, compares it with the previous one, computes the figures
in code, and has the model write only the summary text around them. The
digest goes to Review before anyone shares it.

### Requirements

| ID   | Requirement                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Source           |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| A-1  | A person loads a deals export into a Space from a CSV file: at most 2 MB and 5,000 data rows, UTF-8 with or without a byte order mark, with a header row. A larger file is refused with its size or row count; nothing is loaded.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Owner, US-37     |
| A-2  | The first time, the person maps the CSV's columns: **Deal ID**, **Deal name**, **Stage**, **Amount** and **Close date** are required, and **Pipeline** and **Currency** are optional. NorthGTM proposes a mapping from the header names (for example HubSpot's `Record ID`, `Deal Name`, `Deal Stage`, `Amount`, `Close Date`, `Pipeline`). When the close dates could be read day first or month first (every day is 12 or less), the person picks which; dates in `YYYY-MM-DD` need no choice. The mapping is saved in the Space and offered again next time.                                                                                                                                                                                         | Owner, Review    |
| A-3  | The person marks which stages mean **Won** and which mean **Lost**; every other stage is open. A stage is a stage value within its pipeline, so the same name in two pipelines is marked separately; a CSV without a **Pipeline** column is one pipeline. Saved in the Space with the mapping. A stage not seen before is open until the person marks it, and the load says how many new stages it found. A digest uses the marks saved when it runs, for both exports it compares.                                                                                                                                                                                                                                                                     | A-8, Owner       |
| A-4  | A row is skipped, with its row number and reason, when its Deal ID is empty or repeats an earlier row, or when its amount or close date is filled but can't be read. An empty amount or close date is kept as missing: the deal counts in every count, adds nothing to amounts, and is in no close-date figure; the digest says how many deals have no amount and how many have no close date. Amounts are read with or without a currency sign, with `,` as the thousands separator and `.` as the decimal point. If a **Currency** column is mapped and holds more than one value, the load is refused and names the currencies; NorthGTM converts no currency.                                                                                       | Owner, Review    |
| A-5  | With the Space's saved HubSpot private app key (Phase 6), a person loads deals from HubSpot instead, read-only: ID, name, pipeline, stage, amount, currency and close date. It needs the `crm.objects.deals.read` scope; without it the load is refused and names the scope. Stage names, and which stages are won or lost, come from HubSpot's deal pipelines (whether that read needs only this scope is confirmed in the architecture stage). More than 5,000 deals, or deals in more than one currency, is refused, as for a CSV.                                                                                                                                                                                                                   | Owner            |
| A-6  | Each load is kept in the Space as an export: its time, its source (file name, or HubSpot) and its rows. Exports are kept until a person deletes one. A digest keeps its own figures and their rows, so deleting an export doesn't change a digest made from it. Nothing is written back to the CRM.                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Owner, Review    |
| A-7  | **Pipeline digest** compares an export with the previous export from the same source in the Space (CSV with CSV, HubSpot with HubSpot), matching deals by Deal ID. The digest names both exports and their times. With no previous export, it shows only the A-8 figures that need one export and says "No earlier export to compare with."                                                                                                                                                                                                                                                                                                                                                                                                             | Owner            |
| A-8  | NorthGTM computes the figures in code, not the model, for all pipelines together and for each pipeline: open deals (count, total amount), open deals by stage (count, amount), open deals with a close date on the export's day or in the 30 days after it, and open deals past their close date. With a previous export, also: new deals, deals no longer in the export, won and lost since then (deals won or lost now that were open or absent before; count, amount), stage changes (from and to, with the pipeline when it changed), close dates moved later, and amounts changed (old and new). A digest covers every pipeline in the export.                                                                                                     | Owner, US-37     |
| A-9  | Every figure records the rows that make it. On the digest, each figure opens its rows: Deal ID, name, stage, amount, close date and the row number in the export, with the previous values for a change. A figure with no rows shows 0, not a blank.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | US-37            |
| A-10 | The model writes a summary of at most 200 words. It gets the figures and, for each figure, at most the 10 rows with the largest amounts, and no other data, so a 5,000-row export fits a local model. A check, **Figures traced**, fails when the summary has a number written in digits that isn't one of the digest's figures, an amount or date of a row the model was given, or part of a deal name in those rows; it names the number. An amount matches when its digits are equal, with or without a currency sign and separators; a rounded or shortened amount (`1.2M`) fails. The model is told to write numbers in digits; numbers written as words aren't checked, and the guide says so. A failing check blocks **Approve**, as for drafts. | US-37, standing  |
| A-11 | The digest goes to **Review** as its own item with the checks **Figures traced**, **No banned phrases** and **Length**. A person can edit the summary before approving (Phase 4.5); the checks run again on the edit. The figures can't be edited. Approval is a typed name, as today.                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | US-37, Phase 4.5 |
| A-12 | After approval, the digest can be copied as Markdown or downloaded as a `.md` file: summary, figures, and each figure's rows by Deal ID and name. Nothing is sent or shared by NorthGTM.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Standing         |
| A-13 | The digest run shows **Analyst** as the agent that writes the summary. The Analyst is a role over the existing worker; no new worker type.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Roadmap          |
| A-14 | Before the run starts, the dialog names the model and says that the figures and up to 10 rows per figure (deal names, stages, amounts, dates) are sent to it, so a cloud model's provider receives them.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Standing         |
| A-15 | In Sessions, **Add agent**'s **Start from a role** offers **Analyst** next to Researcher and Writer, with the existing Terminal and File Write toolkits. Its instructions say to work only from files the person gives, show the rows behind each figure, and never send anything. It is an ordinary custom worker, like the other presets.                                                                                                                                                                                                                                                                                                                                                                                                             | Owner, US-27     |
| A-16 | Digests are in the desktop app only, like the rest of GTM. In a read-only Space, exports and digests can be viewed but not loaded, run, deleted or decided.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Standing         |
| A-17 | **Pipeline digest** is a playbook in `content/playbooks/`, listed on **Playbooks** with the others. Its input is an export in the Space, the newest by default. A digest run is a run like any other: it shares the run cap, can be cancelled and times out as other runs do.                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Roadmap, Phase 4 |

### Not in Phase 8

- Scheduled weekly digests (decision 5's automations); a person starts each
  one.
- Deals from CRMs other than HubSpot by API; their CSV exports work.
- Currency conversion; forecasts, predictions or win probabilities.
- Writing anything back to the CRM.
- Charts; figures by owner or company.
- Picking an export other than the previous one to compare with.

### Exit criteria

- Library tests: CSV mapping and skipped rows, won and lost stages, every A-8
  figure and its rows against a hand-checked pair of exports, and **Figures
  traced** passing and failing.
- Brain tests: CSV and HubSpot loads (against a local fake of HubSpot's
  documented API), the missing-scope refusal, the digest run with a scripted
  model, and its review item.
- In the app: load two exports, run the digest, open a figure's rows, edit,
  approve, copy and download; add the Analyst in a Session; in light and dark
  themes, at 200% zoom, by keyboard and in German.
- Earlier phases' tests pass unchanged.
- **Open until the owner runs it:** the digest end to end with a local model
  on a real machine, and a HubSpot load with a real account.

### Owner decisions (2026-12-17)

- Deals come from a CSV export or from HubSpot with the saved key.
- Code computes the figures; the model writes only the summary, and
  **Figures traced** blocks numbers that aren't figures.
- "Weekly" means comparing an export with the previous one; started by hand.
- The Analyst preset gets the Terminal and File Write toolkits.
- A digest covers every pipeline, with figures by pipeline and stage.
- A summary that misstates the figures but uses only traced numbers passes
  **Figures traced** (found in the test stage). The check stays as it is;
  the guide tells the person to read the summary against the figures before
  **Approve** (decided after the test stage).

### Review of the requirements (2026-12-17)

Checked against the code. Fixed in the table above:

- Empty amounts and close dates (A-4): CRM exports often leave them blank;
  skipping those rows would drop real deals from the counts. They are kept and
  counted as missing.
- Dates and numbers (A-2, A-4): `03/04/2026` reads two ways, so the person
  picks the order when the file doesn't settle it. Amounts use `.` as the
  decimal point; a file with `1.234,56` amounts is read wrongly and is out of
  scope.
- Rows sent to the model (A-10, A-14): 5,000 rows don't fit a 7B local
  model's context. The model gets up to 10 rows per figure, and
  **Figures traced** allows only those rows' values.
- Number words and shortened amounts (A-10): the check reads digits only.
- Won and lost since the previous export (A-8) and which stage marks a
  digest uses (A-3) are now defined.
- A digest keeps its figures and rows (A-6), so deleting an export changes no
  digest.
- The digest is a playbook that shares the run cap, cancel and timeout
  (A-17), as the roadmap says.
- The Analyst preset (A-15) uses the Brain's existing terminal toolkit. A
  custom worker gets it with its defaults: safe mode on, working in the
  Session's `file_save_path` folder
  (`backend/app/agent/toolkit/terminal_toolkit.py`). The **Add agent** tool
  picker doesn't list Terminal today; the preset sets the toolkit directly,
  as the Researcher and Writer presets do.

Owner answer (2026-12-17), now in A-3 and A-8:

1. **More than one pipeline.** A digest covers every pipeline: figures for
   all pipelines together and for each one, with stages marked per
   pipeline.

## 2. Design

Follows the [design system](../../design-system/design.md) and
[product terminology](../../product-terminology.md). No new primitive, token
or exception. It reuses the **Accounts** import dialog's file step and
skipped-rows list, the **Playbooks** start dialog and run page, the Review
card with edit (Phase 4.5), `ApprovedActions`' copy and download, and
`Button`, `Select`, `Table`, `Dialog`, `AlertDialog`, `Alert`, `Card`,
`DsText` and `DsIcon`. Strings marked "(reused)" already exist; every other
string is new, in all 11 languages, with plural forms wherever a count
appears. "Deal", "export", "pipeline" and "stage" are the UI words; backend
names are set in the architecture stage.

### Sidebar and address

**Deals** sits between **Campaigns** and **Playbooks**, icon `ChartColumn`
(`main`). The address is `/gtm?view=deals`. The digest's run page stays on **Playbooks**
(`&playbook=pipeline-digest&run=<id>`), as for every playbook (A-17).

### Deals view

- Description: "Load a deals export from a CSV file or from HubSpot. Pipeline
  digest compares each export with the one before it."
- Header actions: **Load CSV** (`primary`, `sm`), **Load from HubSpot**
  (`secondary`, `sm`) and **Stages** (`secondary`, `sm`). **Load from
  HubSpot** is disabled without a saved HubSpot key, with the hint
  "Connect HubSpot in Space settings first." (reused). **Stages** is
  disabled until a CSV export exists. In a read-only Space there are no
  actions, and an information `Alert` says "This Space is read-only, so its
  deal exports can't be changed." (A-16).
- **Empty:** "No deal exports yet" / "Load a CSV export of your deals, or
  load them from HubSpot." with **Load CSV**.
- **Table**, newest first, 100 rows at a time with **Show {{count}} more
  exports**: **Export** (the file name, or "HubSpot"), **Loaded** (time), **Deals** (count), **Pipelines**
  (count) and **Digest**: a button **Run digest** that opens the start
  dialog with this export chosen, or, after a run, the run's state linking to
  its page, and a `ghost` icon-only **Delete export** button labelled "Delete {{name}}" (not in a read-only Space).
- Loading, error with **Try again** (reused), and no Space, as on
  **Accounts**.

### Load CSV dialog

Title "Load deals from a CSV file". Three steps in one `Dialog`; **Back**
returns to the previous step.

1. **File.** Body "A CSV export of your deals with a header row: at most 2
   MB and 5,000 rows." and **Choose file** (reused pattern). Refusals under
   the button: the reused not-UTF-8 and too-large messages, "This file has
   {{count}} rows. A deals export can have at most 5,000." and "This file
   has amounts in {{count}} currencies: {{currencies}}. Export one currency
   at a time."
2. **Columns.** One `Select` per field: **Deal ID**, **Deal name**,
   **Stage**, **Amount**, **Close date** (required), **Pipeline** and
   **Currency** (optional, with "None" first). Each lists the file's
   headers, proposed from the saved mapping, then from the header names.
   A required field left empty shows "Choose the column for {{field}}." under it, and a column chosen for two fields shows "{{column}} is already used for {{field}}." under the second. When the close dates can be read both ways, **Date order** appears:
   **Day first (31/12/2026)** or **Month first (12/31/2026)**, with no
   default and the hint "Every date in this file could be read either way."
   **Next**.
3. **Result**, after the Brain loads the file: "Loaded {{count}} deals in
   {{pipelines}} pipelines.", "Skipped {{count}} rows." with the reused
   skipped-rows list ("Row {{row}}: {{reason}}"), "{{count}} deals have no
   amount." and "{{count}} deals have no close date." when any, and "Found
   {{count}} stages not marked yet. Until you mark them, they count as
   open." with **Mark stages**. **Done** closes the dialog and focuses the
   new export's row.

Skip reasons: "No deal ID", "Same deal ID as row {{row}}", "Amount isn't a
number: {{value}}", "Close date isn't a date: {{value}}". **Load** is busy
as **Loading…**; a failure shows "The export didn't load: {{message}}".

### Load from HubSpot

A `Dialog` titled "Load deals from HubSpot", body "Reads every deal in
HubSpot: ID, name, pipeline, stage, amount, currency and close date.
Nothing is written to HubSpot." **Load** (busy "Reading deals… {{count}} so far", plural forms, with **Cancel** that stops the read and loads nothing). Refusals:
"The HubSpot key doesn't have the crm.objects.deals.read scope. Add it to
the private app in HubSpot, then try again.", "HubSpot has more than 5,000
deals. NorthGTM loads at most 5,000.", "HubSpot has deals in {{count}} currencies: {{currencies}}. NorthGTM compares one currency; load a CSV export of one currency instead.", and the reused HubSpot errors. The result step is the CSV one without the stage
line: HubSpot marks won and lost itself.

### Stages dialog

Title "Mark won and lost stages". Body "Stages from CSV exports. Every stage
you don't mark is open. HubSpot exports use HubSpot's own won and lost
stages." A `Table`: **Pipeline** (empty for a CSV without one), **Stage**,
and a `Select` (`sm`) labelled "{{stage}} in {{pipeline}}" (or "{{stage}}")
with **Open**, **Won** and **Lost**. Stages not marked yet come first,
under "Not marked yet". **Save** (busy **Saving…**, reused) and **Cancel**
(reused). Saving changes no digest already made (A-3).

### Deleting an export

**Delete export** confirms "Delete this export?" / "Its {{count}} deals are
deleted from NorthGTM. Digests made from it keep their figures." with
**Delete export** (`tone="error"`) and **Cancel** (reused). Afterwards
"Export deleted." is announced and focus moves to the next row's delete
button, or **Load CSV** after the last.

### Pipeline digest start dialog

The **Playbooks** start dialog (reused) with one input, **Export** (a
`Select` of the Space's exports, newest first, as "{{name}} · {{time}} ·
{{count}} deals"). Under it, "Compared with {{name}} · {{time}}." or "No
earlier export from this source to compare with." Then (A-14): "The
figures and up to 10 deals per figure (names, stages, amounts, dates) are
sent to {{model}}." **Start** (reused). With no export: "Load a deals
export on Deals first." and **Open Deals**; **Start** is disabled.

### Digest on the run page

The run page (reused) shows the agent as **Analyst** (A-13) in the activity
list, then a section headed **Pipeline digest** (`h3`, `section`):

- The comparison line: "{{export}} ({{time}}) compared with {{previous}}
  ({{time}})." or "No earlier export to compare with."
- The **Summary** in a `Card` (`base` text), with the reused edited-by line.
- **Figures**: a `Table` per scope, headed "All pipelines" and then each
  pipeline by name (`h4`, `base`, semibold). Rows: **Figure**, **Deals**,
  **Amount**, and a `ghost` `sm` button **Show deals**, labelled "Show the
  {{count}} deals in {{figure}}". A figure with 0 deals shows 0 and no
  button (A-9). Open deals by stage are rows named "Open in {{stage}}".
  Stage changes, close dates moved later and amount changes show counts
  only; their deals show the old and new value. The missing-data lines from
  the load follow the table.
- **Show deals** opens a `Dialog` titled the figure's name with a `Table`
  of its deals, 100 at a time: **Deal ID**, **Deal**, **Stage**, **Amount**,
  **Close date**, **Row**, and, for a change, **Before** ("{{old}} →
  {{new}}"). Closing returns focus to the button.
- **Checks** (reused list) and **Open in Review** (reused).

Figure names: "Open deals", "Closing in the next 30 days", "Past close
date", "New deals", "No longer in the export", "Won", "Lost", "Stage
changed", "Close date moved later", "Amount changed". Amounts show with the
export's currency code when it has one ("USD 1,240,000"), in the app
language's number format; with no currency, the number alone.

### Review

- A digest card shows "Pipeline digest" as its kind (new `gtm-kind-*`
  string), the export's name, the summary, a collapsed **Figures** section
  (`Button` `ghost` `sm` "Show figures" / "Hide figures", `aria-expanded`)
  with the same tables and **Show deals**, and the checks.
- **Edit** (reused, Phase 4.5) edits the summary only; the figures stay.
- **Figures traced** failing shows "{{numbers}} isn't a figure or a value of
  the deals sent to the model." with the numbers in the order found, at
  most 10, then "and {{count}} more".
- Approve, reject and the typed name are unchanged.
- After approval: **Copy** (reused) puts the Markdown on the clipboard, and
  **Download** (reused) saves `pipeline-digest-{{date}}.md` (A-12).

### Sessions: Analyst role

**Add agent** → **Start from a role** gains **Analyst**, after Writer.
Name "Analyst"; tools Terminal and File Write. Description, which becomes
the instructions: "You analyse sales data, such as CSV exports of deals,
in this session's files. Work only from files the person gives you. For
every figure you report, say which rows it comes from. Don't estimate or
fill gaps; say what the data doesn't show. Never send, post or publish
anything." The Session header shows "Analyst" as for the other roles.

### Announcements and focus

Loaded, skipped and saved results are in a polite live region. After a
load, focus moves to the new export's row; after **Mark stages**, to the
first stage not marked; after deleting an export, as above. Dialogs
return focus to the control that opened them.

### Playbooks and notices

**Pipeline digest** is listed on **Playbooks** after **Launch kit**, with the
description "Compares a deals export with the one before it, works out the
figures, and has the Analyst write a summary. Nothing is shared: the digest
goes to Review." A digest run gives the same run notices as other runs
(reused): finished with a review item, or failed with its reason.

### Review of the design (2026-12-17)

Checked against the code and the requirements. Fixed above:

- An export page that listed every deal was cut: no requirement needs it.
  Deleting moved to a row button on **Deals**.
- The Columns step refuses one column for two fields.
- HubSpot's currency refusal says what to do instead; the CSV wording
  ("Export one currency at a time") didn't fit.
- **Pipeline digest**'s description on **Playbooks** and its run notices
  are named.
- `ChartColumn` is in the installed icon set.

## 3. Architecture

Recorded in [ADR 0010: pipeline digest and Analyst role](../../architecture/0010-pipeline-digest.md).

- **Library:** `northgtm_gtm/deals.py` (CSV header, mapping, parsing,
  amounts, dates, currency) and `northgtm_gtm/digest.py` (figures, the deals
  sent to the model, **Figures traced**, Markdown); `run_digest` in `runner.py`. Playbooks gain the `export` input and the `pipeline_digest` output; `PlaybookRun` and `OutputEdit` gain `digest`, and an edit changes only the summary.
- **Storage:** `gtm_deal_exports`, `gtm_deals`, `gtm_deal_settings` and
  `gtm_deal_stages`. A run stores its figures, so deleting an export changes
  no digest.
- **HubSpot:** reads of deals and deal pipelines; won and lost from the
  stage's `probability`. A load is a job in Brain memory, stored only when
  every deal is read.
- **Runs:** the digest's figures are computed when the run is recorded; the
  run task makes one call to the Analyst for the summary. It shares the run
  cap, cancel and timeout.
- **App:** **Deals** view, three dialogs, the digest view on the run page and
  in Review, the `export` input in the start dialog, and the Analyst preset.
- **Design correction:** the run page names no agent today; while a digest
  runs it says "The Analyst is writing the summary", and the summary is
  headed "Summary · Analyst".
- **Open:** whether `crm.objects.deals.read` covers the pipelines read, and
  `deal_currency_code`, aren't stated in HubSpot's guides; the owner's run
  with a real account confirms them. **No new dependency.**
- **Build order:** library, Brain, app.

## 4. Implementation

Built 2026-12-17 on `claude/happy-hawking-in70cq`: library, Brain, then app.

- **Library** (5d01957, c01568d): `northgtm_gtm/deals.py` and
  `northgtm_gtm/digest.py`, `run_digest` in `runner.py`, the
  `pipeline-digest` playbook and two contract schemas.
- **Brain** (93fa993): the four deal tables and `gtm_digest_deals` in
  `store.py`, `deals_store.py`, `deals_load.py` (the HubSpot load job),
  deal reads in `hubspot.py`, digest runs in `service.py`, and
  `gtm_deals_controller.py`. 20 tests and one scripted end-to-end digest.
- **App** (20402ca, 3d3c075): the **Deals** view, the CSV, HubSpot and stages
  dialogs, the digest view on the run page and in **Review**, the `export`
  input in the start dialog, and the **Analyst** preset; strings in 11
  languages.
- Differences from the design, recorded in ADR 0010: the CSV header read
  returns which date columns read both ways, so the date order is asked only
  for them; the HubSpot load runs in a thread; a run's figures go to its
  task, not into `request_json`; two more error codes, `key_unavailable` and
  `revision_conflict`.

## 5. Test

Run 2026-12-17 in this container.

| Criterion                                                                                                      | Result                           | Evidence                                                                                                                        |
| -------------------------------------------------------------------------------------------------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Library: CSV mapping and skipped rows, won and lost stages, every A-8 figure, **Figures traced**               | Passed                           | `test_deals.py` 15 tests, `test_digest.py` 21 tests (every figure against a hand-checked pair); libraries 326 passed, 1 skipped |
| Brain: CSV and HubSpot loads, the missing-scope refusal, the digest run with a scripted model, its review item | Passed                           | `tests/app/gtm/test_deals.py` 20 tests against the local HubSpot fake; `test_gtm_playbooks.py` digest end to end                |
| In the app: two exports, the digest, a figure's rows, edit, approve, copy, download; the Analyst preset        | Passed                           | See below; app GTM 518 passed                                                                                                   |
| Themes, 200% zoom, keyboard, German                                                                            | Passed                           | See below                                                                                                                       |
| Earlier phases' tests pass unchanged                                                                           | Passed                           | Brain GTM and scripted end-to-end 388 passed, 2 skipped                                                                         |
| The digest end to end with a local model on a real machine                                                     | **Open until the owner runs it** | Here the model is qwen2.5 3B on a CPU                                                                                           |
| A HubSpot load with a real account                                                                             | **Open until the owner runs it** | Here HubSpot is the local fake                                                                                                  |

**In the desktop app**, with Ollama serving qwen2.5 3B:

- **Deals** with no export showed the empty state; **Stages** was disabled.
- **Load CSV** with a week-1 file: the columns were proposed, and because
  its close dates read both ways **Date order** was required ("Choose the
  date order."). The result, in a live region, read "Loaded 6 deals in 2
  pipelines. 1 deal has no amount. 1 deal has no close date. Found 4 stages
  not marked yet …"; **Done** focused the new row.
- A week-2 file skipped "Row 8: Same deal ID as row 7" and "Row 9: Amount
  isn't a number: lots". **Mark stages** opened the stages dialog on the
  first stage not marked; marking Closed won, Closed lost and Live and
  saving announced "Stages saved."
- **Run digest** named the previous export, the model and what is sent to
  it. The run page said "Writing the digest". The figures matched a count by
  hand: open 3 for 13,200, won 2 for 14,000, lost 1 for 30,000.50, the new,
  gone, close-date and amount-change deals. **Show deals** on Stage changed
  listed each deal with "Negotiation → Closed won" under **Before**; Escape
  returned focus to the button.
- In **Review**, **Edit** with "9999" in the summary failed **Figures
  traced** ("9999 isn't a figure or a value of the deals sent to the model.")
  and blocked **Approve**; after a second edit the checks passed and
  **Approve** recorded the name. **Copy** put the Markdown on the clipboard
  and **Download** produced `pipeline-digest-2026-12-17.md` with the summary,
  three tables and each figure's deals.
- **Cancel digest** on a running digest showed "Digest cancelled" with
  focus on it, and the notice "Digest cancelled: week-1.csv".
- **Load from HubSpot**, against the fake with 133 deals in 2 pipelines,
  loaded two weeks. The digest's figures matched a count by hand (Sales: 127
  open for USD 8,503,199, 2 won, 1 lost; Renewals: 1 won), and the Amount
  changed deal showed "USD 6,000 → USD 9,999". The missing-scope, two-currency
  ("HubSpot has deals in 2 currencies: EUR, USD. …") and refused-key messages
  showed as designed; **Cancel** during a read stored nothing.
- **Delete** asked "Delete this export?" with its 133 deals, announced
  "Export deleted." and focused the next row's delete button.
- **Add agent** in a Session offered **Analyst**, which filled the name, the
  instructions, Terminal and File Write.
- Light and dark themes at 1440 × 900 and at 720 × 450 (200% zoom) on
  **Deals**, the stages dialog, the run page and **Show deals**, also in
  German: no sideways scrolling of the page and no page errors.

**The summaries from qwen2.5 3B were wrong** and still passed every check:
"no deals that were won or lost" for the CSV pair, and "130 new deals" and
"75 deals with past close dates" for HubSpot (1 and 0). **Figures traced**
only checks that each number is somewhere in the digest; 130, 75 and the
others are. A 7B model run on the CSV pair (115 seconds) was closer but
still said no new deals were added. The figures are right in every case;
the summary needs the person's reading before **Approve**. The owner chose
to keep the check and document the limit in the guide.

Testing found 8 issues, each fixed with a test:

1. A running digest offered **Cancel research**, and its cancelled and
   failed cards and notices said "Research" (d7bf18a).
2. A failed or cancelled digest has no result, so the runs list and notices
   named it by run ID; runs now keep the export's name in
   `playbook_runs.export_name` (d7bf18a).
3. Amounts dropped trailing zeros: 30,000.5 for 30,000.50 (d7bf18a).
4. The model read the figures as JSON; a plain-text list per pipeline, with
   values before, is digest prompt version 2 (d7bf18a).
5. Changes are counted only in the view, as designed, but the Markdown, the
   prompt and **Figures traced** used a sum of the changed deals' amounts
   (67c508f).
6. Starting or cancelling a HubSpot deals load or HubSpot import (Phase 6)
   dropped focus to the page (fd5e2cc).
7. Every HubSpot export's delete button was named "Delete HubSpot"; the
   name now has the load time (ad4d6ab).
8. At 200% zoom export names broke mid-word (ad4d6ab).

Not checked live: a read-only Space (unit tests only); more than 100
exports or 100 deals in one figure (Brain paging tests); a load of 5,000
deals; running a Session with the Analyst; a screen reader; real 200% zoom;
the full Brain and app suites (about 13 minutes and longer).

## 6. Review

Code review of the Phase 8 change (7816dba..03db5f7), 2026-12-17. Fixed in
1a1c46c, each with a test that fails without the fix:

1. **Figures traced** accepted a number found anywhere inside a deal ID sent
   to the model. HubSpot IDs are 10 or more digits, so most small numbers
   passed; live, "130 new deals" passed because 130 was a deal ID. A deal ID
   now traces only whole, and a number inside a deal name only with no digit
   right before or after it (A-10 allows "part of a deal name").
2. An open deal closing on the export's day was in neither **Closing in the
   next 30 days** nor **Past close date**. It now counts in **Closing in the
   next 30 days** (A-8 reworded to say so).
3. HubSpot close dates were taken as UTC dates, so a deal closing at
   midnight in a Tokyo account was dated the day before. The load now reads
   the account's time zone (`GET /account-info/v3/details`) and takes each
   close date in it; a zone this computer doesn't know falls back to the
   account's UTC offset, and a refused read (403) to UTC. HubSpot's guides
   don't name the read's scope or say at what time a picked close date is
   stored; the owner's run with a real account checks both.

Checked after the fixes: libraries 328 passed, 1 skipped; Brain GTM and
scripted end-to-end tests 389 passed, 2 skipped; Ruff on the libraries and on
`app/gtm` and the GTM tests; import boundaries and contract schemas in the
libraries. Not checked: the fixes live in the app (the changed code is in the
libraries and the Brain, covered by the tests above), and a load from a real
HubSpot account.
