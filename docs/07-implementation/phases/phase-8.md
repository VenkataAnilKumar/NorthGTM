# Phase 8 plan: Analyst role

Status: Requirements written and reviewed 2026-12-17, waiting for owner approval · Updated: 2026-12-17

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
| A-3  | The person marks which stage values mean **Won** and which mean **Lost**; every other stage is open. Saved in the Space with the mapping. A stage value not seen before is open until the person marks it, and the load says how many new stage values it found. A digest uses the marks saved when it runs, for both exports it compares.                                                                                                                                                                                                                                                                                                                                                                                                              | A-8              |
| A-4  | A row is skipped, with its row number and reason, when its Deal ID is empty or repeats an earlier row, or when its amount or close date is filled but can't be read. An empty amount or close date is kept as missing: the deal counts in every count, adds nothing to amounts, and is in no close-date figure; the digest says how many deals have no amount and how many have no close date. Amounts are read with or without a currency sign, with `,` as the thousands separator and `.` as the decimal point. If a **Currency** column is mapped and holds more than one value, the load is refused and names the currencies; NorthGTM converts no currency.                                                                                       | Owner, Review    |
| A-5  | With the Space's saved HubSpot private app key (Phase 6), a person loads deals from HubSpot instead, read-only: ID, name, pipeline, stage, amount, currency and close date. It needs the `crm.objects.deals.read` scope; without it the load is refused and names the scope. Stage names, and which stages are won or lost, come from HubSpot's deal pipelines (whether that read needs only this scope is confirmed in the architecture stage). More than 5,000 deals, or deals in more than one currency, is refused, as for a CSV.                                                                                                                                                                                                                   | Owner            |
| A-6  | Each load is kept in the Space as an export: its time, its source (file name, or HubSpot) and its rows. Exports are kept until a person deletes one. A digest keeps its own figures and their rows, so deleting an export doesn't change a digest made from it. Nothing is written back to the CRM.                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Owner, Review    |
| A-7  | **Pipeline digest** compares an export with the previous export from the same source in the Space (CSV with CSV, HubSpot with HubSpot), matching deals by Deal ID. The digest names both exports and their times. With no previous export, it shows only the A-8 figures that need one export and says "No earlier export to compare with."                                                                                                                                                                                                                                                                                                                                                                                                             | Owner            |
| A-8  | NorthGTM computes the figures in code, not the model: open deals (count, total amount), open deals by stage (count, amount), open deals with a close date in the 30 days after the export, and open deals past their close date. With a previous export, also: new deals, deals no longer in the export, won and lost since then (deals won or lost now that were open or absent before; count, amount), stage changes (from and to), close dates moved later, and amounts changed (old and new).                                                                                                                                                                                                                                                       | Owner, US-37     |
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

Question for the owner:

1. **More than one pipeline.** HubSpot accounts often have several deal
   pipelines, and stage names can repeat across them ("Appointment
   scheduled" in two pipelines). Should a digest cover one pipeline the
   person picks, or every pipeline with figures by pipeline and stage?
