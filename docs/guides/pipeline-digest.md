# Write a pipeline digest

Load a deals export from a CSV file or from HubSpot, and **Pipeline digest**
compares it with the export before it. NorthGTM works out the figures from
the deals; the Analyst, your model, writes a summary of up to 200 words. The
digest goes to **Review**. Nothing is shared or written back to your CRM.

## Before you begin

- A Space, and a model under **Settings → Models**.
- A CSV export of your deals, or HubSpot connected in the Space's settings
  with a key that has the `crm.objects.deals.read` scope. See
  [Import accounts from HubSpot](researching-accounts.md#import-accounts-from-hubspot).

## Load a CSV export

1. In the GTM sidebar, select **Deals**, then **Load CSV**.
2. Choose the file: UTF-8, with a header row, at most 2 MB and 5,000 rows.
3. Match each field to a column. **Deal ID**, **Deal name**, **Stage**,
   **Amount** and **Close date** are required; **Pipeline** and **Currency**
   are optional. NorthGTM proposes columns from their names, such as
   HubSpot's `Record ID` and `Deal Stage`, and next time from your last
   choice.
4. If every close date could be read day first or month first, choose a
   **Date order**. Dates such as `2026-12-31` need none.
5. Select **Load**.

The result says how many deals and pipelines were loaded, which rows were
skipped and why, and how many deals have no amount or no close date. A deal
with no amount counts in every count and adds nothing to amounts; a deal
with no close date is in no close-date figure.

Amounts are read with or without a currency sign, with `,` between
thousands and `.` before decimals. A file with `1.234,56` amounts is read
wrongly. A file with more than one currency is refused; NorthGTM converts no
currency.

### Mark won and lost stages

A CSV export doesn't say which stages are won or lost. After a load that
finds new stages, select **Mark stages**, or select **Stages** on **Deals**
later. Choose **Won**, **Lost** or **Open** for each stage and select
**Save**. A stage you don't mark is open. The same stage name in two
pipelines is marked separately. A digest uses the marks saved when it runs.

## Load from HubSpot

1. On **Deals**, select **Load from HubSpot**, then **Load**.
2. Wait while it reads; **Cancel** stops it and loads nothing.

NorthGTM reads every deal's ID, name, pipeline, stage, amount, currency and
close date. Won and lost stages come from HubSpot: a stage at 100%
probability is won and one at 0% is lost. Close dates are read in your
HubSpot account's time zone; if HubSpot doesn't give it, in UTC. More than
5,000 deals, or deals in more than one currency, are refused.

## Run a digest

1. On **Deals**, select **Run digest** on an export's row. Or, on
   **Playbooks**, select **Start** on **Pipeline digest** and choose the
   **Export**.
2. Check what it's compared with: the previous export from the same source
   (CSV with CSV, HubSpot with HubSpot). With none, the digest shows only the
   figures one export can give.
3. Select **Start**.

The dialog names your model. The model receives the figures and up to 10
deals per figure, those with the largest amounts: their IDs, names, stages,
amounts and close dates. A digest run shares the limit of runs at once with
research and can be cancelled like any run.

To load from HubSpot and run the digest every week, see
[Schedule runs](scheduled-runs.md#schedule-a-pipeline-digest).

## Read the digest

The run page shows the comparison, the **Summary · Analyst**, and the figures
for **All pipelines**, then for each pipeline when there are two or more:

| Figure                          | Deals in it                                                            |
| ------------------------------- | ---------------------------------------------------------------------- |
| **Open deals**                  | Every deal not in a won or lost stage, with their total amount         |
| **Open in {stage}**             | Open deals in that stage                                               |
| **Closing in the next 30 days** | Open deals with a close date from the export's day to 30 days after it |
| **Past close date**             | Open deals with a close date before the export's day                   |
| **New deals**                   | Deals not in the previous export                                       |
| **No longer in the export**     | Deals in the previous export but not this one                          |
| **Won**, **Lost**               | Deals won or lost now that were open, or not in the export, before     |
| **Stage changed**               | Deals whose stage changed; counts only                                 |
| **Close date moved later**      | Deals whose close date moved later; counts only                        |
| **Amount changed**              | Deals whose amount changed; counts only                                |

Figures from **New deals** down need a previous export. The export's day is
the day it was loaded.

**Show deals** lists a figure's deals, 100 at a time: **Deal ID**, **Deal**,
**Stage**, **Amount**, **Close date**, the **Row** in the CSV file, and for
a change, **Before**, such as "Negotiation → Closed won".

## Check the summary

**Figures traced** fails when the summary has a number in digits that isn't
a figure, a value of a deal the model was sent, a deal's whole ID, or a
number in a deal's name. It names the numbers, and **Approve** stays blocked
until it passes.

**Read the summary against the figures before you approve.** **Figures
traced** checks only that each number is in the digest, not that it's used
for the right thing. A summary that says "75 deals are past their close
date" passes if 75 is any figure. It doesn't check numbers written as words,
and a rounded amount such as `1.2M` fails. In testing, a small local model
wrote summaries that passed every check and were still wrong.

To fix a summary, select **Edit** in **Review**, change it and select
**Save edit**; the checks run again. The figures can't be edited. See
[Edit before approving](reviewing-drafts.md#edit-before-approving).

## Approve and use it

In **Review**, the digest card shows the export's name, the summary,
**Show figures** and the checks. Approve it with your name, as for a draft.
After approval, **Copy** puts the digest on the clipboard as Markdown and
**Download** saves `pipeline-digest-{date}.md`: the summary, the figures
and each figure's deals by ID and name.

## Delete an export

Select the bin on an export's row, then **Delete export**. Its deals are
deleted from NorthGTM. Digests made from it keep their figures and deals.

In a read-only Space you can read exports and digests but not load, run,
delete or decide.

## Analyse files in a Session

In a Session, open the agents menu, select **Add agent**, then under **Start
from a role** select **Analyst** and **Save changes**. The Analyst gets the
Terminal and File Write toolkits and instructions to work only from files
you give it, say which rows each figure comes from, and never send, post or
publish anything. It's an ordinary agent you can edit.
