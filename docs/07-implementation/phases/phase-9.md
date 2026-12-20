# Phase 9 plan: scheduled runs

Status: Requirements, design and architecture approved 2026-12-18; built and tested 2026-12-18; reviewed 2026-12-20; accepted by the owner 2026-12-20 · Updated: 2026-12-20

Phase 9 lets a person schedule two GTM runs: a pipeline digest from HubSpot
and a campaign run. A scheduled run puts its results in **Review**, the same
as a run started by hand; nothing is sent. It follows the
[six stages](../phase-process.md).

## 1. Requirements

Today every GTM run starts when a person selects **Start**. A founder who
wants a digest every Monday morning, or a campaign's new accounts researched
each week, has to remember to start it. Sessions already have schedules: the
local server keeps them, fires them on time and sends each firing to the open
app, which runs it with the model selected at that moment. Phase 9 uses those
schedules for GTM runs.

### Requirements

| ID   | Requirement                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Source                  |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| S-1  | A person can schedule two kinds of GTM run in a Space: a **HubSpot pipeline digest** and a **campaign run**. Nothing else is schedulable in this phase. A schedule starts the run; every draft and digest it makes goes to **Review** and waits for a person's typed name. Nothing is sent.                                                                                                                                                                                                                                     | Owner                   |
| S-2  | A HubSpot pipeline digest schedule loads deals from HubSpot with the Space's saved key (Phase 8, A-5), then runs **Pipeline digest** on that export against the previous HubSpot export. A CSV digest can't be scheduled: NorthGTM can't fetch a new file by itself, and the schedule dialog says so.                                                                                                                                                                                                                           | Owner                   |
| S-3  | A campaign run schedule stores what **Run playbook** asks for: the playbook (**Account research and outreach draft** or **Outbound sequence**), **Who to write to**, the **Offer**, the title words, the seniority and the accounts. **Accounts** defaults to **Only accounts without a draft from this campaign**; **All accounts** is the other choice. Each firing starts one campaign run with those choices (Phase 7).                                                                                                     | Owner, Phase 7          |
| S-4  | Schedule choices are the ones Session schedules have: once on a date, daily, weekly on chosen weekdays, or monthly on a day of the month; a time of day, in this computer's time zone, as for Session schedules; and an optional end date. A schedule can be edited, turned off and on, and deleted. Deleting a schedule keeps the runs it started. Deleting a campaign deletes its schedules.                                                                                                                                  | Platform                |
| S-5  | A schedule fires only while NorthGTM and its local server are running. A time that passes while either is closed is recorded as **Missed** with its time, and nothing starts late: a firing the server reaches more than 5 minutes after its time is recorded as missed instead of starting, including when the server itself was stopped. The next run is at the next scheduled time.                                                                                                                                          | Owner                   |
| S-6  | A firing runs with the model selected in the app at that moment, as a run started by hand does, whichever Space the app is showing. The model's key stays where it is today; neither the schedule nor the Brain stores it.                                                                                                                                                                                                                                                                                                      | Standing, A-14          |
| S-7  | Each firing has one outcome, kept with the schedule: **Started**, **Failed** (with the reason), **Missed**, **Skipped** (with the reason) or **Interrupted**. A campaign firing's outcome is **Started**, with a link to the campaign run, once the run starts. A digest firing's outcome is set when the digest ends: **Started**, with a link to the digest in **Review**, or **Failed**. The schedule shows its next time and its last 20 outcomes.                                                                          | Owner                   |
| S-8  | A firing fails when its run can't start: no usable model under **Settings → Models** (the reason the run dialogs give today); no HubSpot key, or the key lacks a scope (named); the HubSpot load fails; no account in the run's scope has a matching contact; the campaign was emptied. A digest firing also fails when the digest run fails or times out. Accounts that fail inside a campaign run don't fail the firing; the campaign page counts them as today. A person cancelling a scheduled run doesn't fail the firing. | Owner, Phase 7          |
| S-9  | A firing is skipped, not failed, when the same thing is already running: a run of the same campaign is in progress or paused (including paused because NorthGTM restarted), or a HubSpot deals load is in progress in the Space. A campaign firing set to **Only accounts without a draft from this campaign** is also skipped when every account already has one. The outcome names what was running, or says no account was new.                                                                                              | Phase 7, A-5            |
| S-10 | A digest firing whose load or digest is still going when NorthGTM quits is **Interrupted** when NorthGTM next opens. Like a missed time, it doesn't count toward turning the schedule off.                                                                                                                                                                                                                                                                                                                                      | Owner answer 1          |
| S-11 | Three failures in a row turn a schedule off. It shows "Turned off after 3 failures" and the last failure's reason; a person turns it on again after fixing the cause. A **Started** outcome resets the count. **Missed**, **Skipped** and **Interrupted** outcomes don't count and don't reset it.                                                                                                                                                                                                                              | Owner                   |
| S-12 | The schedule dialog says before saving: which model a firing uses (S-6), that NorthGTM must be open at the scheduled time (S-5), and, for a campaign, how many accounts are in scope now. For a digest it repeats Phase 8's notice of what is sent to the model.                                                                                                                                                                                                                                                                | Standing, A-14          |
| S-13 | A campaign's schedules are shown and made on the campaign page; HubSpot digest schedules on **Deals**. Both are also listed with the Space's other automations, labelled with what they run, so one list shows everything that runs on its own.                                                                                                                                                                                                                                                                                 | Platform                |
| S-14 | When a scheduled run ends while NorthGTM is open, the notice runs already give (drafts in **Review**, failed accounts, or a digest ready) says it was started by a schedule and names it. A firing that fails while NorthGTM is open gives a notice naming the schedule and the reason, and says when the failure turned the schedule off.                                                                                                                                                                                      | Phase 7, owner answer 3 |
| S-15 | Schedules are in the desktop app only, like the rest of GTM. In a read-only Space, schedules can be viewed but not made, edited, turned on or off, or deleted.                                                                                                                                                                                                                                                                                                                                                                  | Standing                |

### Not in Phase 9

- Runs started by signals, webhooks or CRM changes; schedules only.
- Scheduling single-account research, a battlecard or a launch kit; a
  campaign of one account covers the first.
- Catching up missed times, or firing while NorthGTM is closed.
- Sending, or any step after **Review**.
- Scheduling a CSV digest.

### Exit criteria

- Brain tests: a firing starts a campaign run with its stored choices and a
  HubSpot load then digest (against the local fake of HubSpot's API); each
  S-8 failure and S-9 skip; a digest firing interrupted by quitting (S-10);
  the outcome reported back.
- Local server tests: a time passed while the server was stopped is recorded
  as missed, not dispatched, and so is one reached more than 5 minutes late
  (S-5); three failures turn a schedule off, and missed, skipped and
  interrupted firings don't count (S-11).
- In the app: make, edit, turn off and delete both kinds; see a firing start a
  run and its outcome; the read-only Space; in light and dark themes, at 200%
  zoom, by keyboard and in German.
- Earlier phases' tests pass unchanged.
- **Open until the owner runs it:** a schedule firing on a real machine with
  a local model, and a scheduled HubSpot digest with a real account.

### Owner decisions (2026-12-17)

- Schedulable: a HubSpot pipeline digest and a campaign run.
- A time missed while NorthGTM was closed is recorded as missed, not caught
  up.
- Schedules only; signals later.
- A scheduled campaign run covers accounts without a draft from the campaign
  unless **All accounts** is chosen. Three failures in a row turn a schedule
  off.

### Review of the requirements (2026-12-17)

Checked against the code:

- **Late firing after a restart (S-5).** The local server fires every
  schedule whose next time has passed
  (`server/app/domains/trigger/service/trigger_schedule_service.py`,
  `fetch_due_schedules`). A schedule whose time passed while the server was
  stopped fires as soon as it starts, late. If the app is open by then, the
  run starts late, against the owner's "record as missed". S-5 needs the
  server to record such a time as missed instead.
- **Missed times turn schedules off.** The server counts a missed firing as
  a failure toward auto-off (`trigger_service.py`, the `missed` branch). With
  S-11 as first written, a laptop closed for three Mondays would turn a weekly
  digest off. Owner answer 1 below.
- **Schedules belong to a Session.** A schedule today needs a Session
  (`project_id` is required in `server/app/model/trigger/trigger.py`) and
  sends a text prompt to it. A GTM schedule has no Session and starts a GTM
  run instead. How a schedule says which GTM run to start is settled in the
  architecture stage.
- **A firing that finds its run busy (S-9).** The Brain refuses a second run
  of a campaign that is running or paused, and a second HubSpot load in a
  Space. S-9 records those as skipped.
- **Long runs.** The server marks a firing the app hasn't answered within 60
  seconds as missed, and only logs a running one after 10 minutes. A campaign
  run can take hours, so the app must answer at once. S-7 sets a campaign
  firing's outcome when its run starts and a digest firing's when the digest
  ends, a few minutes later.

Owner answers (2026-12-17), now in S-9 and S-11:

1. **Missed times don't count toward turning a schedule off.** Only failures
   count; a schedule missed because the computer was off stays on. Session
   schedules keep today's behaviour.
2. **A firing that finds its run busy is skipped**, not failed, and doesn't
   count toward turning the schedule off.
3. **A failed firing gives a notice** while NorthGTM is open (2026-12-18,
   design review), and says when the failure turned the schedule off.
4. **No new accounts is skipped**, not failed (2026-12-18, architecture
   review): a weekly "new accounts only" schedule in a week with none stays
   on (S-9).

### Second review of the requirements (2026-12-18)

Checked against the code again. Fixed in the table above:

- **When an outcome is set (S-7, S-8).** The first draft both reported
  **Started** at once and failed a firing when its run failed later. Now a
  campaign firing is settled when its run starts, since failed accounts don't
  fail it, and a digest firing when the digest ends.
- **Quitting during a digest firing (S-10, new).** The app reports outcomes,
  so a digest still going when NorthGTM quits has no outcome until it opens
  again. It is **Interrupted** then, and doesn't count toward turning the
  schedule off, following owner answer 1: closing NorthGTM isn't a failure.
- **How late is missed (S-5).** The server looks for due schedules every
  minute (`server/app/core/celery.py`). A firing reached more than 5 minutes
  after its time is missed.
- **Firing in another Space (S-6).** The app fires a schedule whichever Space
  it shows; run notices already cover every Space
  (`src/features/gtm/components/GtmRunNotifications.tsx`).
- **A campaign paused by a restart (S-9).** Its schedule is skipped, naming
  the paused run, until a person resumes or cancels it.
- **Cancelled by a person (S-8).** Not a failure.
- **Deleting a campaign (S-4)** deletes its schedules.
- **No usable model (S-8)** stays a failure: a model can be removed or fail
  its check after setup, and the run dialogs already refuse to start then
  (`gtm-research-no-model`).

Checked and right as written: the schedule choices match the Session
schedule picker (`src/components/Trigger/SchedulePicker.tsx`: one-time,
daily, weekly with weekdays, monthly), and the Space's automations list
already filters by Space (`src/components/Trigger/Triggers.tsx`).

## 2. Design

Follows the [design system](../../design-system/design.md) and
[product terminology](../../product-terminology.md). No new primitive, token
or exception. It reuses the Session schedule picker (`SchedulePicker`), the
schedule wording of the Space's automations list (`formatScheduleLabel`,
"Paused · {{schedule}}", **Pause** and **Resume**), the campaign **Run
playbook** dialog's fields and preview, and `Button`, `Input`, `Select`,
`Table`, `Dialog`, `AlertDialog`, `Alert`, `DropdownMenu`, `DsText` and
`DsIcon`. Strings marked "(reused)" already exist; every other string is new,
in all 11 languages, with plural forms wherever a count appears. "Schedule"
is the UI word; backend names are set in the architecture stage.

### Campaign page

- Header actions gain **Schedule** (`secondary`, `sm`) after **Run
  playbook**, or after **Pause** and **Cancel run** while a run is going.
  It is disabled while the campaign has no accounts, as **Run playbook**
  is. In a read-only Space there are no actions (as today).
- A section headed **Schedules** (`h3`, `section`) follows the run summary
  and comes before the accounts table. With none: "No schedules yet."
  (`meta`).
- When a scheduled run is going or was the last run, the run summary gains
  "Started by the schedule {{schedule}}." (`meta`).

### Deals

- Header actions gain **Schedule digest** (`secondary`, `sm`) after **Load
  from HubSpot**. Without a saved HubSpot key it is disabled with the hint
  "Connect HubSpot in Space settings first." (reused).
- A **Schedules** section, as on the campaign page, between the description
  and the exports table. It lists the Space's digest schedules.

### Schedules table

The same on both pages, one row per schedule, in the order made:

- **Schedule**: the name (`base`, semibold) and, for a campaign, a `meta`
  line "{{playbook}} · {{accounts}}", where accounts is "All accounts" or
  "Only accounts without a draft from this campaign" (new: the **Run
  playbook** choices carry a count, which changes between runs).
- **When**: the schedule label (reused, for example "Every Mon at 09:00"),
  with "Ends {{date}}" (`meta`) when it has an end date.
- **Next**: the next time; "Paused · {{schedule}}" (reused) when paused by a
  person; "Turned off after 3 failures" (warning text, semibold) when turned
  off by failures; "Ended" for a one-time schedule that has fired or a
  schedule past its end date.
- **Last run**: the last outcome (below), or "Not run yet".
- A `ghost` icon-only button labelled "More actions for {{name}}" (reused)
  opens a menu: **History**, **Edit** (reused), **Pause** or **Resume**
  (reused), and **Delete** (reused, error text). A read-only Space shows
  **History** only.

When a schedule is turned off by failures, a warning `Alert` under the table
says "{{name}} turned off after 3 failures in a row. Last: {{reason}} Fix the
cause, then resume it." with **Resume**. Resuming starts the count again from
0; a person can resume it before fixing the cause, and it then turns off
again after 3 more failures. With one or two failures in a row,
**Last run** shows the failure and `meta` text "{{count}} of 3 failures in a
row".

### Outcomes

Each outcome is a status word and a detail:

| Outcome     | Detail                                                                                                                                                      |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Running     | "Loading deals from HubSpot…" or "Digest running…" (digest only)                                                                                            |
| Started     | Campaign: "{{count}} accounts queued." Digest: "Digest in Review." with **Open in Review** (reused)                                                         |
| Failed      | The reason, below                                                                                                                                           |
| Missed      | "NorthGTM or this computer wasn't running at {{time}}, so it didn't run."                                                                                   |
| Skipped     | "{{campaign}} was still running.", "{{campaign}} was paused.", "No accounts without a draft from this campaign." or "A HubSpot deals load was in progress." |
| Interrupted | "NorthGTM closed before the digest finished."                                                                                                               |

Failure reasons are the messages the run dialogs give today (reused): no
usable model (`gtm-research-no-model`), "Connect HubSpot in Space settings
first.", the missing-scope message, the HubSpot load refusals (more than
5,000 deals, several currencies) and errors, and "No account has a matching
contact. Try other title words." New ones: "The campaign has no accounts."
and "The digest failed: {{reason}}".

The status word is a `Tag` (`xs`, `outline`), as Review's kind tag:
Started `success`, Failed `error`, and Running, Missed, Skipped and
Interrupted `neutral`. The detail follows in `meta` text. The word is always
there, so status isn't shown by color alone.

### History dialog

**History** opens a `Dialog` titled "History of {{name}}" with a `Table` of
the last 20 firings, newest first: **Time** (the scheduled time), **Outcome**
and **Detail**, as above. With none: "Not run yet." **Close** (reused)
returns focus to the menu button.

### Schedule dialog

One `Dialog` for making and editing. Titles: "Schedule a playbook on
{{name}}" (campaign), "Schedule pipeline digest" (Deals), and "Edit
schedule" (both). Fields, in order:

1. **Name** (`Input`, at most 100 characters), filled with "{{playbook}} on
   {{campaign}}" or "Pipeline digest from HubSpot". Empty shows "Enter a
   name." under it.
2. Campaign only: the **Run playbook** fields (reused): **Playbook**, **Who
   to write to**, **Offer**, **Title words**, **Seniority** and **Accounts**,
   with **Accounts** set to **Only accounts without a draft from this
   campaign** for a new schedule. Under them, the preview lines for
   matched, without a match and researched before (reused) count the
   campaign now, followed by "Counted now. Each run counts again when it
   starts. With a cloud model, each run is paid like one you start
   yourself." The reused "Starts {{count}} runs…" line isn't shown: nothing
   starts on **Save**.
3. Digest only: "Each run loads deals from HubSpot, then compares them with
   the previous HubSpot export. A CSV digest can't be scheduled: NorthGTM
   can't fetch a new file by itself."
4. **When**: the schedule picker (reused): once on a date, daily, weekly on
   chosen weekdays, or monthly on a day; time, in this computer's time zone;
   optional end date.
   Its failure-count field isn't shown; the count is fixed at 3 (S-11).
5. An information `Alert` (`role="note"`) with, one per line:
   - "Runs with the model selected in NorthGTM when it runs; now that's
     {{model}}." With no usable model, the reused no-model message instead,
     and **Save** is disabled.
   - "NorthGTM must be open at that time. A time it's closed is recorded as
     missed and doesn't run later."
   - "Three failures in a row turn this schedule off."
   - Digest only: "The figures and up to 10 deals per figure (names,
     stages, amounts, dates) are sent to {{model}}." (reused)
   - Campaign only: the search hint when search isn't set up (reused).

**Save** (`primary`, busy "Saving…", reused from campaigns) and **Cancel** (reused). A
failed save shows "The schedule wasn't saved: {{message}}" above the buttons.
When 25 automations are already on, saving or resuming one more is refused
with "25 automations are on, the most NorthGTM allows. Pause one first."
Editing keeps the schedule's history and failure count. Pausing, editing or
deleting a schedule doesn't stop a run it already started; the run carries
on and is stopped from its own page.

### Deleting

**Delete** confirms in an `AlertDialog`: "Delete {{name}}?" / "It won't run
again. Runs it started, and their drafts and digests, stay." with **Delete
schedule** (`tone="error"`) and **Cancel** (reused). Deleting a campaign
with schedules adds to its confirmation: "Its {{count}} schedules are
deleted too."

### The Space's automations list

GTM schedules are listed with the Space's other automations (reused list).
Each shows its name, a `meta` label "Campaign run" or "Pipeline digest from
HubSpot", and the reused status line (next time or paused). The label leaves
out the campaign's name, which can change after the schedule is saved; the
default schedule name carries it. For GTM schedules the list's failure lines
use the GTM wording: "{{count}} of 3 failures in a row" and "Turned off
after 3 failures", not "runs did not complete". Selecting one, or **Edit**, opens the page it
belongs to (the campaign page or **Deals**); **Edit** opens its schedule
dialog there. **Pause**, **Resume** and **Delete** work in the list as for
other automations, except in a read-only Space, where a GTM schedule's menu
has no actions and selecting it still opens its page (S-15). **Run now** isn't offered for a GTM schedule: **Run
playbook** and **Run digest** start the same runs by hand.

In a Space with no Session, the sidebar's **Automations** and its shortcut
open this list on the Space page; **Add** there still asks for a Session,
since a Session automation needs one (S-13).

### Notices

The run notices (reused) gain a second line when a schedule started the
run: "Started by the schedule {{schedule}}." This covers a campaign run's
finished and paused notices and a digest's ready and failed notices.

A firing that fails while NorthGTM is open gives an error notice in any
Space: "{{schedule}} didn't run: {{reason}}" with **Open schedule**, which
opens the schedule's page. When that failure turns the schedule off, the
notice is "{{schedule}} didn't run and is turned off after 3 failures:
{{reason}}". Missed, skipped and interrupted firings give no notice; they are
in the schedule's **Last run** and **History**.

### Announcements and focus

"Schedule saved.", "Schedule paused.", "Schedule resumed." and "Schedule
deleted." are announced in the page's polite live region. After saving,
focus moves to the schedule's row menu button; after deleting, to the next
row's menu button, or **Schedule** (**Schedule digest**) after the last.
Dialogs return focus to the control that opened them.

### States to check

Empty, one schedule, paused, turned off after failures, the failure notice, one-time and done,
running digest, each outcome, no model, no HubSpot key, read-only Space; in
light and dark themes, at 200% zoom, by keyboard and in German.

### Review of the design (2026-12-18)

Checked against the code and the requirements. Fixed above:

- **S-3 missed two fields.** **Run playbook** also asks **Who to write to**
  and **Offer** (`CampaignRunDialog.tsx`); S-3 and the dialog now include
  them.
- **Counts that go stale.** The **Accounts** choices and the "Starts
  {{count}} runs" preview carry counts from the moment the dialog opens. A
  schedule shows the choices without counts and says each run counts again.
- **Failure count.** The schedule picker shows a failure-count field
  (`SchedulePicker.tsx`, `max_failure_count`); S-11 fixes it at 3, so the
  GTM dialog hides it.
- **The 25 limit.** The local server allows at most 25 automations on per
  person (`trigger_crud_service.py`, `MAX_ACTIVE_PER_USER`); GTM schedules
  count toward it, and the refusal is worded for them.
- **The automations list can't open GTM dialogs.** `src/components` may not
  import `src/features` (`scripts/check-import-boundaries.mjs`), so the list
  opens the schedule's page by address instead.

Checked and kept: **Pause** and **Resume** are the words the automations list
already uses for turning a schedule off and on; "Turned off after 3
failures" stays for the automatic case (S-11). **Running** is shown while a
digest firing is going; it isn't an outcome (S-7).

### Second review of the design (2026-12-18)

Checked against the code again. Fixed above:

- **Resuming after auto-off.** The local server's activate doesn't reset
  the failure count (`trigger_crud_service.py`, `activate`), so a resumed
  schedule would turn off at its next failure. Resuming now starts the count
  from 0.
- **Read-only Space in the automations list.** The list has no read-only
  state (`Triggers.tsx`), so it would let a GTM schedule in a read-only
  Space be paused or deleted, against S-15. Its menu now has no actions
  there.
- **Stale campaign names.** The list loads automations from the local
  server, which doesn't know a campaign's current name; the label is now
  "Campaign run" alone.
- **Failure wording in the list.** The list says "runs did not complete"
  (`triggers.json`); GTM schedules use "failures", as S-11 does.
- **Status colour.** Outcomes use the `Tag` primitive with a tone, as
  Review's kind tag does, not text colours.
- **Missed wording.** A computer asleep at the time is missed too; the
  detail now says "NorthGTM or this computer wasn't running".
- **Runs already started** carry on when their schedule is paused, edited
  or deleted.
- **Failure notices.** A failure turned a schedule off without telling
  anyone. Owner answer (2026-12-18): a failed firing gives a notice while
  NorthGTM is open, naming the reason, and says when the schedule turned off
  (owner answer 3; S-14 updated).

## 3. Architecture

Recorded in [ADR 0011: scheduled runs](../../architecture/0011-scheduled-runs.md).

- **Local server:** a GTM schedule is a `trigger` with `space_id`, no
  `project_id` (the column becomes nullable) and `config.gtm` saying what to
  run; `max_failure_count` is 3. For GTM schedules only: a time reached more
  than 5 minutes late is recorded as missed without dispatching, missed and
  cancelled firings don't count toward auto-off, and resuming resets the
  count. The event carries `gtm` and the schedule's name.
- **Outcomes:** Started is `completed`, Failed `failed`, Missed `missed`,
  and Skipped and Interrupted `cancelled`, each with
  `output_data.gtm` holding the outcome, a reason code and its values.
- **Brain:** `gtm_schedule_firings`, keyed by the server's execution ID. One
  endpoint starts a firing: it checks the model, the campaign or HubSpot
  key, and whether the same thing is running, then starts the campaign run,
  or a HubSpot load followed by a digest run in a Brain task. Firings still
  running at start-up become interrupted. Campaign and playbook runs gain
  `schedule_name`.
- **App:** events with `gtm` go to a new `GtmScheduleRunner` beside the run
  notices instead of the Session executor; it posts firings to the Brain,
  reports ended firings to the server, and shows failure notices. Schedules
  use the existing trigger API; the automations list opens GTM pages by
  address.
- **No new dependency.** One server migration.
- **Build order:** server, Brain, app.

### Review of the architecture (2026-12-18)

Checked against the code. Fixed in the ADR:

- **No new accounts.** With **Only accounts without a draft**, an empty
  scope raises `NoMatchingContactError` (`campaigns.py`, `create_run`), a
  failure, so three quiet weeks would turn a weekly schedule off. Owner
  answer 4: it is skipped. S-9 and the design's outcome table updated.
- **The run cap.** A digest run is refused when the cap is reached
  (`TooManyRunsError`); a scheduled digest now waits for a slot instead of
  failing.
- **Races with runs started by hand.** The Brain's own refusals
  (`CampaignRunActiveError`, `LoadRunningError`) map to skipped, so a run a
  person starts a moment earlier isn't a failure.
- **Missed then run.** An execution the server marks missed after 60
  seconds without an acknowledgement could still have been run by the app.
  The app now runs it only after the server's `ack_confirmed`.
- **Deleted schedules.** Reporting a firing of a deleted schedule gets 404;
  it is marked reported instead of being retried forever.
- **`project_id` can be null** in the server's output and the app's type.

Checked and right as written: deleting a Space deletes its triggers by
`space_id` (`space_service.py`), so GTM schedules go with it.

## 4. Implementation

Built 2026-12-18 on `claude/happy-hawking-in70cq`: server, Brain, then app.

- **Local server** (6965268): migration `trigger_project_optional`
  (`trigger.project_id` nullable), `config.gtm` in
  `ScheduleTriggerConfig`, create and update rules, read-only refusals,
  late times recorded as missed (latest 20), GTM failure counting, resume
  resets, and `gtm` and `trigger_name` on `execution_created`. 38 new tests.
- **Brain** (a0a7341): `gtm_schedule_firings`,
  `backend/app/gtm/schedule_firings.py`, `gtm_schedules_controller.py`,
  `schedule_name` on campaign and playbook runs, firings interrupted at
  start-up. 16 new tests.
- **App** (e36630e): the GTM event queue gated on `ack_confirmed`,
  `GtmScheduleRunner`, the schedule dialog with `CampaignRunFields` shared
  with **Run playbook**, the **Schedules** section, history and outcome
  tags, failure notices, the automations list changes and 69 strings in 11
  languages.
- Differences from the architecture are recorded in ADR 0011.

## 5. Test

Run 2026-12-18 in this container: the local server with Postgres 16, Redis
and a Celery worker with beat; the desktop app with Ollama serving qwen2.5
3B on a CPU; HubSpot as the local fake of its API.

| Criterion                                                                                                      | Result                           | Evidence                                                                                                                                           |
| -------------------------------------------------------------------------------------------------------------- | -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Brain: campaign and digest firings, each S-8 failure and S-9 skip, the S-10 interruption, the reported outcome | Passed                           | `test_schedule_firings.py` 16 tests; Brain GTM and scripted end-to-end 405 passed, 2 skipped (before the fixes below, which don't touch the Brain) |
| Local server: missed times (S-5), the three-failure turn-off and what doesn't count (S-11)                     | Passed                           | `test_gtm_schedules.py` 37 tests, `test_execution_ack.py` 2 tests; server 267 passed                                                               |
| In the app: make, edit, turn off and delete; a firing starting a run and its outcome                           | Passed, after fixes 1 to 4       | See below; app GTM, Trigger, GlobalSearch and hooks tests 1,014 passed                                                                             |
| In the app: the read-only Space                                                                                | **Not checked in the app**       | The demo has no legacy Space; `Schedules.test.tsx` and the server's 403 tests cover it                                                             |
| Themes, 200% zoom, keyboard, German                                                                            | Passed                           | See below                                                                                                                                          |
| Earlier phases' tests pass unchanged                                                                           | Passed                           | As above                                                                                                                                           |
| A schedule firing on a real machine with a local model                                                         | **Open until the owner runs it** | Here the model is qwen2.5 3B on a CPU                                                                                                              |
| A scheduled HubSpot digest with a real account                                                                 | **Open until the owner runs it** | Here HubSpot is the local fake                                                                                                                     |

To avoid waiting a day between firings, `trigger.next_run_at` was set in
Postgres to the next minute (or, for the late case, 10 minutes back); the
schedules themselves were made and changed in the app. The test campaign was
made through the app's own API module, as Phase 7 tested that dialog.

**In the desktop app:**

- **Deals** before a HubSpot key: **Schedule digest** was disabled with
  "Connect HubSpot in Space settings first." With the key, the dialog showed
  the name, the digest note, the model ("Ollama · qwen2.5-3b-t3:latest"),
  the open-app and failure notes and what is sent to the model. Saved daily
  at 16:29: the server row has no Session, the Space, a failure limit of 3
  and `gtm.kind` `hubspot_digest`.
- **The first two firings were missed with the app open** (fix 1). After the
  fix, a firing 158 seconds after the app connected was acknowledged in 6 ms.
  The row showed **Running** with "Digest running…", the new HubSpot export
  "Writing the digest", then **Started** with "Digest in Review." and
  **Open in Review**. The server execution is `completed` with
  `output_data.gtm` naming the run and review item. A later firing's notice
  read "Digest ready for review: HubSpot. Started by the schedule Pipeline
  digest from HubSpot." with **Open Review**, on **Accounts**.
- A campaign schedule on "Engineering leads" (big.example, acme.example,
  over.example from the HubSpot import), title words "Engineer": the dialog
  said "1 of 3 accounts have a matching contact. 2 will be listed as No
  matching contact." The firing started campaign run 8ab3be873d84 with 1
  account queued, contact "Person1 Big · Engineer"; the campaign page said
  "Started by the schedule Account research and outreach draft on
  Engineering leads." and the row "1 account queued."
- Firing again while that run was going: **Skipped**, "Engineering leads was
  still running."; the server stored `cancelled` and the failure count stayed 0.
- Quitting NorthGTM (Electron and the Brain stopped by signal) during a
  digest firing's digest step, then reopening: **Interrupted**, "NorthGTM
  closed before the digest finished."; reported as `cancelled`.
- **Edit** opened with the saved values; title words "Zzz" showed "No
  account has a matching contact. Try other title words." and saved. Three
  firings failed with that reason, each with the notice "… didn't run: No
  account has a matching contact. Try other title words." and **Open
  schedule**; the row showed "2 of 3 failures in a row". The third notice
  said "… didn't run and is turned off after 3 failures: …"; the row's
  **Next** read "Turned off after 3 failures" and an alert offered
  **Resume**, which announced "Schedule resumed." and reset the count.
- With the app closed, a firing became **Missed** after 60 seconds; a time
  10 minutes past was recorded **Missed** at the next poll, not sent, and
  **Next** moved to the next daily time. Neither counted as a failure.
- **History** listed the 20 latest firings with their outcomes and details,
  newest first by scheduled time (fix 3).
- **Pause** showed "Paused · Daily at 20:41" and the menu offered
  **Resume**; **Delete** asked "Delete Account research and outreach draft
  on Engineering leads? It won't run again. Runs it started, and their
  drafts and digests, stay.", announced "Schedule deleted." and moved focus to a secondary button in
  the page header; its name, **Schedule** by the design, wasn't read.
- Search found both schedules under **Automations**; opening one opens its
  campaign page or **Deals** (fix 4).
- By keyboard: Tab reached the row's **More actions**, Enter and the arrow
  keys opened **History**, and Escape returned focus to **More actions**.
- Light and dark themes at 1440 × 900 and 720 × 450 (200% zoom) on
  **Deals**, the row menu, **History** and the schedule dialog, the last in
  German: no sideways scrolling and no page errors.

Testing found these issues. Fixed, each with a test that fails without it:

1. **Every scheduled run was missed on Postgres**, Session schedules too. The
   server's subscribe WebSocket kept one database session open from sign-in;
   Postgres ends a connection idle in a transaction after 60 seconds, so
   every acknowledgement after the first minute raised, the error was
   swallowed and the socket stopped reading. Each database use now gets its
   own short session, and a failed acknowledgement is logged without ending
   the loop (cc88813).
2. The schedules table asked the Brain for a pending firing's record, which
   can't exist yet, and logged "Firing not found" every 5 seconds (cc88813).
3. **History** showed scheduled times in the server's order, by when a
   firing was recorded, so a time found late sat above a later one
   (cf06860).
4. Opening a GTM schedule from search showed the Sessions workspace, where
   nothing shows it (cf06860).
5. German: the picker's one-time tab read "Einesmal"; now "Einmalig"
   (cf06860).

For the owner:

6. **S-13: the automations list can't be opened in a Space with no
   Session.** The sidebar's **Automations** says "Select a session", and the
   list renders only inside a Session. In a GTM-only Space, schedules show
   only on the campaign page and **Deals**. Allowing the list without a
   Session needs its **Add** to handle having none. Fixed 2026-12-20 (§7).
7. **S-4 promises a time-zone choice; the reused picker has none.** It always
   uses the computer's time zone. Either S-4 says so, or the picker gains a
   time-zone field. The owner chose the first, 2026-12-20 (§7).
8. Nits in the reused picker and table: **When** uses 24-hour times and
   **Next** 12-hour ones ("Daily at 16:29", "4:29 PM"); "Expiration Date",
   "Preview Scheduled Times" and "One Time" are in title case; the picker's
   "NorthGTM needs to be open then." repeats the dialog's note; a paused
   row's **Next** repeats **When** ("Paused · Daily at 20:41").

Not checked in the app: the `no_new_accounts` and `load_running` skips and
the failure reasons other than no matching contact (Brain tests cover them);
**Outbound sequence**, one-time, weekly and monthly schedules; a campaign run
started by a schedule reaching a draft (the fake's domains have no pages, and
its one research run was interrupted on purpose); the automations list's GTM
rows (issue 6; `TriggerListItem.gtm.test.tsx` covers them).

## 6. Review

Code review of the Phase 9 change (1702194..69c81b2), 2026-12-20. Fixed, each
with a test that fails without the fix:

1. A one-time schedule found late was recorded as missed but listed as
   **Paused**, and **Resume** failed: the server turned it off without
   setting its last run time, which the app needs to show it ended. The late
   path now sets it.
2. **Edit** on a GTM schedule in a Space's **Automations** list opened the
   Sessions workspace, not the campaign page or **Deals**, as the design
   says. It now opens the schedule's dialog there.
3. A firing the Brain refused, or that didn't reach it, stayed **Running**
   until NorthGTM restarted. It is now read again after 5 seconds and, with
   no firing in the Brain, reported failed with the new reason "The run
   couldn't start: {{message}}" and a notice. The server also refused fewer
   specs than the Brain: it now takes only the Brain's seniority values and
   needs a title word.
4. At start-up, one failed read of a firing stopped the check of every later
   running execution. Each is now checked on its own, and one not read is
   read again every 5 seconds.
5. `PUT /trigger/{id}` with `status` turned a GTM schedule on without the
   25-schedule limit or clearing its failures. The server now refuses it;
   the app uses activate and deactivate.
6. Firings the server never confirmed stayed in the app's memory. They are
   dropped after 2 minutes; the server marks them missed after 60 seconds.

Checked after the fixes: server 269 passed, Ruff counts unchanged on the
changed files; app tests for GTM, automations, search, hooks and Home 1,141
passed; type check, import boundaries, locale parity, design tokens, ESLint
and Prettier on the changed files. The Brain is unchanged. Not checked: the
fixes in the running app.

## 7. Follow-up: S-13 and S-4 (2026-12-20)

Owner answers 2026-12-20: open the Space page's list for S-13; reword S-4.

- **S-13.** In a Space with no Session, the sidebar's **Automations** and the
  Automations shortcut open the Space page's **Automations** tab instead of
  "Select a session". With no Space, the message stays. **Add automation**
  in the sidebar still asks for a Session. That list now labels GTM
  schedules **Campaign run** or **Pipeline digest from HubSpot**; it showed
  **Schedule**. In an archived or legacy Space, a GTM schedule's row has no
  actions and still opens its page, as the design says; before, it offered
  **Activate** and **Delete**, which the server refuses.
- **S-4.** Reworded: times are in this computer's time zone, as for Session
  schedules. No code change.

Checked: the 2 changed test files and the new
`test/unit/components/Home/HomeTriggersGtm.test.tsx`, 41 tests, pass; 5 of
them fail without the change. Type check, import boundaries, locale parity,
design tokens, ESLint and Prettier on the changed files. Not checked: the
change in the running app.
