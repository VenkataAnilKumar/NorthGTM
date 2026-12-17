# Phase 8 plan: Analyst role

Status: Requirements written 2026-12-17, waiting for owner approval · Updated: 2026-12-17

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

| ID   | Requirement                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Source           |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| A-1  | A person loads a deals export into a Space from a CSV file: at most 2 MB and 5,000 data rows, UTF-8, with a header row. A larger file is refused with its size or row count; nothing is loaded.                                                                                                                                                                                                                                                                           | Owner, US-37     |
| A-2  | The first time, the person maps the CSV's columns: **Deal ID**, **Deal name**, **Stage**, **Amount** and **Close date** are required, and **Currency** is optional. NorthGTM proposes a mapping from the header names (for example HubSpot's `Record ID`, `Deal Name`, `Deal Stage`, `Amount`, `Close Date`). The mapping is saved in the Space and offered again next time.                                                                                              | Owner            |
| A-3  | The person marks which stage values mean **Won** and which mean **Lost**; every other stage is open. Saved in the Space with the mapping. A stage value not seen before is open until the person marks it, and the load says how many new stage values it found.                                                                                                                                                                                                          | A-4              |
| A-4  | A row is skipped, with its row number and reason, when its Deal ID is empty or repeats an earlier row, its amount isn't a number, or its close date isn't a date. Amounts are read with or without a currency sign and thousands separators. If a **Currency** column is mapped and holds more than one value, the load is refused and names the currencies; NorthGTM converts no currency.                                                                               | Owner            |
| A-5  | With the Space's saved HubSpot private app key (Phase 6), a person loads deals from HubSpot instead, read-only: ID, name, stage, amount and close date. It needs the `crm.objects.deals.read` scope; without it the load is refused and names the scope. Stage names, and which stages are won or lost, come from HubSpot's deal pipelines (whether that read needs only this scope is confirmed in the architecture stage). More than 5,000 deals is refused, as in A-1. | Owner            |
| A-6  | Each load is kept in the Space as an export: its time, its source (file name, or HubSpot) and its rows. Exports are kept until a person deletes one. Nothing is written back to the CRM.                                                                                                                                                                                                                                                                                  | Owner            |
| A-7  | **Pipeline digest** compares an export with the previous export from the same source in the Space (CSV with CSV, HubSpot with HubSpot), matching deals by Deal ID. The digest names both exports and their times. With no previous export, it shows only the A-8 figures that need one export and says "No earlier export to compare with."                                                                                                                               | Owner            |
| A-8  | NorthGTM computes the figures in code, not the model: open deals (count, total amount), open deals by stage (count, amount), open deals with a close date in the 30 days after the export, and open deals past their close date. With a previous export, also: new deals, deals no longer in the export, won and lost since then (count, amount), stage changes (from and to), close dates moved later, and amounts changed (old and new).                                | Owner, US-37     |
| A-9  | Every figure records the rows that make it. On the digest, each figure opens its rows: Deal ID, name, stage, amount, close date and the row number in the export, with the previous values for a change. A figure with no rows shows 0, not a blank.                                                                                                                                                                                                                      | US-37            |
| A-10 | The model writes a summary of at most 200 words from the figures and their rows only. It gets no other data. A check, **Figures traced**, fails when the summary has a number that isn't one of the digest's figures, an amount or date of a row behind them, or part of a deal name in those rows; it names the number. A failing check blocks **Approve**, as for drafts.                                                                                               | US-37, standing  |
| A-11 | The digest goes to **Review** as its own item with the checks **Figures traced**, **No banned phrases** and **Length**. A person can edit the summary before approving (Phase 4.5); the checks run again on the edit. The figures can't be edited. Approval is a typed name, as today.                                                                                                                                                                                    | US-37, Phase 4.5 |
| A-12 | After approval, the digest can be copied as Markdown or downloaded as a `.md` file: summary, figures, and each figure's rows by Deal ID and name. Nothing is sent or shared by NorthGTM.                                                                                                                                                                                                                                                                                  | Standing         |
| A-13 | The digest run shows **Analyst** as the agent that writes the summary. The Analyst is a role over the existing worker; no new worker type.                                                                                                                                                                                                                                                                                                                                | Roadmap          |
| A-14 | Before the run starts, the dialog names the model and says that the figures and their rows (deal names, stages, amounts, dates) are sent to it, so a cloud model's provider receives them.                                                                                                                                                                                                                                                                                | Standing         |
| A-15 | In Sessions, **Add agent**'s **Start from a role** offers **Analyst** next to Researcher and Writer, with the existing Terminal and File Write toolkits. Its instructions say to work only from files the person gives, show the rows behind each figure, and never send anything. It is an ordinary custom worker, like the other presets.                                                                                                                               | Owner, US-27     |
| A-16 | Digests are in the desktop app only, like the rest of GTM. In a read-only Space, exports and digests can be viewed but not loaded, run, deleted or decided.                                                                                                                                                                                                                                                                                                               | Standing         |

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
