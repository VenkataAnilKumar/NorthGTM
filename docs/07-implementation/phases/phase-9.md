# Phase 9 plan: scheduled runs

Status: Requirements written and reviewed 2026-12-17, waiting for owner approval · Updated: 2026-12-17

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

| ID   | Requirement                                                                                                                                                                                                                                                                                                                                                                             | Source         |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- |
| S-1  | A person can schedule two kinds of GTM run in a Space: a **HubSpot pipeline digest** and a **campaign run**. Nothing else is schedulable in this phase. A schedule starts the run; every draft and digest it makes goes to **Review** and waits for a person's typed name. Nothing is sent.                                                                                             | Owner          |
| S-2  | A HubSpot pipeline digest schedule loads deals from HubSpot with the Space's saved key (Phase 8, A-5), then runs **Pipeline digest** on that export against the previous HubSpot export. A CSV digest can't be scheduled: NorthGTM can't fetch a new file by itself, and the schedule dialog says so.                                                                                   | Owner          |
| S-3  | A campaign run schedule stores what **Run playbook** asks for: the playbook (**Account research and outreach draft** or **Outbound sequence**), the title words, the seniority and the accounts. **Accounts** defaults to **Only accounts without a draft from this campaign**; **All accounts** is the other choice. Each firing starts one campaign run with those choices (Phase 7). | Owner, Phase 7 |
| S-4  | Schedule choices are the ones Session schedules have: once on a date, daily, on chosen weekdays, or monthly on a day of the month; a time of day; a time zone (the computer's by default); and an optional end date. A schedule can be edited, turned off and on, and deleted. Deleting one keeps the runs it started.                                                                  | Platform       |
| S-5  | A schedule fires only while NorthGTM and its local server are running. A time that passes while either is closed is recorded as **Missed** with its time, and nothing starts late: when NorthGTM opens, the next run is at the next scheduled time. This holds when the local server was stopped too.                                                                                   | Owner          |
| S-6  | A firing runs with the model selected in the app at that moment, as a run started by hand does. The model's key stays where it is today; neither the schedule nor the Brain stores it. If no model is selected, the firing fails with that reason.                                                                                                                                      | Standing, A-14 |
| S-7  | Each firing has one outcome, kept with the schedule: **Started** (with a link to the campaign run or the digest), **Failed** (with the reason), **Missed** or **Skipped** (with the reason). The schedule shows its next time and its last 20 outcomes.                                                                                                                                 | Owner          |
| S-8  | A firing fails when its run can't start or doesn't finish: no model selected; no HubSpot key, or the key lacks a scope (named); the HubSpot load fails; no account in the run's scope has a matching contact; the digest run fails or times out. Accounts that fail inside a campaign run don't fail the firing; the campaign page counts them as today.                                | Owner, Phase 7 |
| S-9  | A firing is skipped, not failed, when the same thing is already running: a run of the same campaign is in progress or paused, or a HubSpot deals load is in progress in the Space. The outcome names what was running.                                                                                                                                                                  | Phase 7, A-5   |
| S-10 | Three failures in a row turn a schedule off. It shows "Turned off after 3 failures" and the last failure's reason; a person turns it on again after fixing the cause. A started run resets the count. **Missed** and **Skipped** firings don't count and don't reset it.                                                                                                                | Owner          |
| S-11 | The schedule dialog says before saving: which model a firing uses (S-6), that NorthGTM must be open at the scheduled time (S-5), and, for a campaign, how many accounts are in scope now. For a digest it repeats Phase 8's notice of what is sent to the model.                                                                                                                        | Standing, A-14 |
| S-12 | A campaign's schedules are shown and made on the campaign page; HubSpot digest schedules on **Deals**. Both are also listed with the Space's other automations, labelled with what they run, so one list shows everything that runs on its own.                                                                                                                                         | Platform       |
| S-13 | When a scheduled run ends while NorthGTM is open, the notice runs already give (drafts in **Review**, failed accounts, or a digest ready) says it was started by a schedule and names it.                                                                                                                                                                                               | Phase 7        |
| S-14 | Schedules are in the desktop app only, like the rest of GTM. In a read-only Space, schedules can be viewed but not made, edited, turned on or off, or deleted.                                                                                                                                                                                                                          | Standing       |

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
  S-8 failure and S-9 skip; the outcome reported back.
- Local server tests: a time passed while the server was stopped is recorded
  as missed, not dispatched (S-5); three failures turn a schedule off, a
  missed or skipped time doesn't count (S-10).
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
  S-10 as first written, a laptop closed for three Mondays would turn a weekly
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
  run can take hours, so the app must answer at once and report the outcome
  when the run ends.

Owner answers (2026-12-17), now in S-9 and S-10:

1. **Missed times don't count toward turning a schedule off.** Only failures
   count; a schedule missed because the computer was off stays on. Session
   schedules keep today's behaviour.
2. **A firing that finds its run busy is skipped**, not failed, and doesn't
   count toward turning the schedule off.
