# Phase 7 plan: campaigns

Status: Requirements, design and architecture approved 2026-12-16; built 2026-12-16; tested and reviewed 2026-12-17; accepted by the owner 2026-12-17 · Updated: 2026-12-17

Phase 7 builds campaigns from
[decision 4](../open-decisions.md#4-what-a-campaign-is): a named list of
accounts in a Space, and a playbook run over every account on it, reviewed
together (US-36). It follows the [six stages](../phase-process.md).

## 1. Requirements

Today a person starts each run by hand, one account at a time, and at most 2
runs go at once (`NORTHGTM_GTM_MAX_CONCURRENT_RUNS`); a run with a local model
can take up to 30 minutes. With hundreds of accounts imported by CSV or from
HubSpot, starting them one by one doesn't work. Phase 7 lets a person put
accounts in a campaign and run a playbook over all of them, with each draft
still reviewed and approved by a person.

### Requirements

| ID   | Requirement                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Source               |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------- |
| C-1  | A campaign has a name (1 to 100 characters, unique in its Space) and belongs to one Space. It can be created, renamed and deleted. "Campaign" never names a Space.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Decision 4           |
| C-2  | On **Accounts**, a person ticks accounts and adds them to a new or existing campaign. Any account in the Space can be added: imported by CSV, from HubSpot, or researched. An account is in a campaign at most once and can be in several campaigns. A campaign holds at most 1,000 accounts, the CSV import's limit. **Select all** ticks every account in the Space, not only the 100 the list shows: the Brain resolves them, so it includes accounts researched only in runs older than the newest 200 that **Accounts** lists. An account in the Space is one imported into it, or the company of an **Account outreach** or **Outbound sequence** run in it. | Owner                |
| C-3  | A campaign page lists its accounts and lets a person remove them. Removing an account from a campaign doesn't remove the account. Removing an account from the Space removes it from every campaign; if it was waiting in a campaign run, it isn't run. Removing a waiting account from the campaign drops it from the run too.                                                                                                                                                                                                                                                                                                                                    | Owner, C-2           |
| C-4  | **Run playbook** on a campaign offers **Account outreach** and **Outbound sequence**, the playbooks that are about one account. **Competitive battlecard** and **Launch kit** aren't offered. **Who to write to** and **Offer** start from the Space's settings and apply to every account in the run.                                                                                                                                                                                                                                                                                                                                                             | Owner, Phase 4       |
| C-5  | The person gives one or more title words (for example `RevOps, Sales`). For each account, the contact is the first of its stored HubSpot contacts whose job title contains one of the words, ignoring case, trying the words in the order given, then contacts with an email before those without, then by name. A contact whose email is on the Space's suppression list is passed over. At least one title word is needed. The contact's name, title and email fill the run's contact.                                                                                                                                                                           | Owner, Phase 6       |
| C-6  | An account with no matching contact, including every account with no stored contacts (any account imported only by CSV), isn't run and is listed as **No matching contact**, so the person can research it by hand. Before the run starts, the dialog says how many accounts have a matching contact and how many don't.                                                                                                                                                                                                                                                                                                                                           | Owner                |
| C-7  | Every account in a campaign run gets its own run and review item, as if started by hand. The draft checks and approval are unchanged: nothing in a campaign is approved, saved or sent without a person.                                                                                                                                                                                                                                                                                                                                                                                                                                                           | US-36, standing      |
| C-8  | The Brain keeps a queue per campaign run and starts the next account when a run slot frees. A campaign uses at most the run cap minus one slot (1 of the default 2), but at least 1, so a person can start research by hand while it runs; runs started by hand share the cap as today. The queue is stored. The model and search settings, API key included, are held in the Brain's memory only, from when the run starts or resumes. After NorthGTM restarts, a campaign run with accounts waiting is paused with "Paused: NorthGTM restarted.", and a run in progress then is marked failed, as today.                                                         | Owner                |
| C-9  | A person can pause a campaign run (no new account starts; runs in progress finish), resume it with the model and search now selected in the app, or cancel it (accounts still waiting are dropped; runs in progress are cancelled). Only one run of a campaign goes at a time.                                                                                                                                                                                                                                                                                                                                                                                     | Owner                |
| C-10 | One account's failure doesn't stop the others. A run that fails, times out or is cancelled counts as failed or cancelled for that account, and the queue goes on.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | US-36                |
| C-11 | The campaign page shows, for the latest run of the campaign: waiting, researching, in Review, approved, rejected, failed, cancelled and no matching contact, each as a number, and each account's state on its row, 100 rows at a time. The Brain counts them over all the campaign's runs, with no 200-run limit.                                                                                                                                                                                                                                                                                                                                                 | US-36                |
| C-12 | **Review** can be filtered by campaign: only items from runs started for that campaign, read from the Brain for that campaign with no 200-item limit, 100 at a time. Runs and review items record the campaign they were started for; a run started by hand records none. **Accounts** and unfiltered **Review** keep their 200 limits (the roadmap's server-side query item); the guides say so.                                                                                                                                                                                                                                                                  | US-36, Owner         |
| C-13 | Deleting a campaign cancels its run if one goes, and removes the campaign and its account list. Runs, drafts and decisions stay; their campaign shows as deleted and the Review filter no longer offers it.                                                                                                                                                                                                                                                                                                                                                                                                                                                        | C-1                  |
| C-14 | Campaigns are in the desktop app only, like the rest of GTM. In a read-only Space they can be viewed but not created, changed or run.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Standing             |
| C-15 | The person picks one seniority for every matched contact when starting the run (**Individual contributor**, **Manager**, **Director**, **VP** or **C-level**). A contact whose title contains VP, SVP, EVP or Vice President is treated as at least **VP**, and one whose title contains Chief, CEO, CFO, CTO, COO, CMO, CRO, President (not Vice President), Founder or Co-founder as **C-level**; words match whole, ignoring case. The title words only raise seniority, so a campaign can't pass **Recipient not human-owned** for a contact a person must write to.                                                                                           | Owner, Phase 1 check |
| C-16 | The run dialog offers **All accounts** or **Only accounts without a draft from this campaign**: accounts never run in it, and those that ended as **No matching contact**, failed or cancelled. The second is chosen when the campaign has run before. With **All accounts**, accounts that already have a completed run in the Space get a new run, and the dialog says how many of the accounts were researched before.                                                                                                                                                                                                                                          | Owner                |
| C-17 | The start dialog names the model the runs will use and how many runs will start. Each run uses the model as a run started by hand does, so a cloud model is paid per run.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Review               |

### Not in Phase 7

- Linking a Session to a campaign (a later phase).
- Importing a CSV straight into a campaign; campaigns as saved filters.
- Picking each account's contact by hand before a run; drafts addressed to a
  role without a person.
- Battlecards and launch kits over a campaign.
- Scheduled or signal-driven campaign runs (decision 5's automations).
- Raising the 2-run cap or running on several machines.
- Sending: approved drafts still go only to the drafts folder (Phase 5).

### Exit criteria

- Brain tests: a campaign run starts every account with a matching contact,
  never more than the cap minus one at once, skips accounts without one, goes on after a
  failure, pauses, resumes and cancels, and is paused after a Brain restart
  with its queue kept and no key stored.
- Library tests for contact matching by title words and the seniority
  raised by title words.
- In the app: create a campaign, add accounts from **Accounts**, run a
  playbook, watch the counts, filter **Review** by the campaign; in light and
  dark themes, at 200% zoom, by keyboard and in German.
- Earlier phases' tests pass unchanged.
- **Open until the owner runs it:** a campaign of at least 10 accounts with a
  local model on a real machine.

### Owner decisions (2026-12-16)

- Accounts get into a campaign by ticking them on **Accounts**.
- Each account's contact is matched by title words from its HubSpot contacts;
  accounts without one are skipped.
- The Brain queues a campaign's accounts within the run cap and keeps the
  queue across restarts.
- **Account outreach** and **Outbound sequence** only; Review filters by
  campaign; Sessions later.
- One seniority picked per run, raised by VP and C-level title words (C-15).
- Accounts already researched run again with **All accounts**; a later run
  can take only accounts without a draft from the campaign (C-16).

### Review of the requirements (2026-12-16)

Checked against the code. Fixed in the table above:

- **Select all** (C-2): **Accounts** shows 100 rows at a time since Phase 6,
  so ticking 1,000 accounts one page at a time isn't workable.
- A waiting account removed from the campaign is dropped from its run (C-3).
- Contact matching (C-5): at least one word; contacts with an email first;
  a contact on the suppression list is passed over, since its draft would
  fail **Recipient not suppressed**.
- Accounts imported only by CSV have no stored contacts, so they are always
  **No matching contact** (C-6); the dialog's count says so.
- A read-only Space can't create, change or run campaigns (C-14).
- The start dialog names the model and the number of runs (C-17): 1,000 runs
  on a cloud model cost what 1,000 runs started by hand cost.

Owner answers (2026-12-16), now in C-8, C-9, C-11, C-12 and C-15:

1. **The model key after a restart.** The key stays in Brain memory; after a
   restart the campaign run is paused, and **Resume** continues with the
   model now selected in the app. The Brain never stores a model key.
2. **Runs started by hand during a campaign.** A campaign leaves one slot
   free, so it takes about twice as long with the default cap of 2.
3. **The 200-item limits.** The campaign page and Review's campaign filter
   query the Brain for the campaign; **Accounts** and unfiltered **Review**
   keep their limits for the roadmap's server-side query item.
4. **Title words for seniority.** SVP and EVP added for VP; President,
   Founder and Co-founder for C-level.

## 2. Design

Follows the [design system](../../design-system/design.md) and
[product terminology](../../product-terminology.md). No new primitive, token
or exception. It reuses the **Playbooks** list and run pages, the Phase 6
100-row paging on **Accounts**, `Checkbox`, `Select`, `Input`, `Table`,
`Dialog`, `AlertDialog`, `Alert` and `DropdownMenu`. Strings marked "(reused)"
already exist; every other string is new, in all 11 languages, with plural
forms wherever a count appears. "Campaign" is the UI word and the backend word.

### Sidebar and address

**Campaigns** sits between **Accounts** and **Playbooks**, icon `ListChecks`
(`main`). The address is `/gtm?view=campaigns`, and a campaign page
`&campaign=<id>`. Review takes `&campaign=<id>` for its filter (C-12).

### Campaigns list

- Description: "A campaign is a list of accounts in this Space. Run a
  playbook over all of them; each draft still goes to Review."
- Header action **New campaign** (`primary`, `sm`). In a read-only Space
  there is no action, and an information `Alert` says "This Space is
  read-only, so its campaigns can't be changed." (C-14).
- **Empty:** "No campaigns yet" / "Tick accounts on Accounts and choose Add
  to campaign." with **New campaign** and **Open Accounts**.
- **Table**, newest first: **Campaign** (a button with the name, opening the
  page), **Accounts** (count), **Run** and **Created**. **Run** reads "Not
  run", "Running: {{done}} of {{total}}", "Paused", "Paused: NorthGTM
  restarted.", "Finished {{time}}" or "Cancelled {{time}}". {{done}} counts the accounts whose run ended; {{total}} counts the accounts the run started with a matching contact.
- Loading, error with **Retry** (reused), and no Space as on **Accounts**.

### New campaign and Rename

A `Dialog` with one field, **Name** (required, at most 100 characters).
Errors under the field: "Enter a name." and "{{name}} is already a campaign
in this Space." **Create** (busy **Creating…**) or, for Rename, **Save**
(busy **Saving…**), and **Cancel** (reused). After **Create**, the campaign
page opens with focus on its heading.

### Accounts: ticking accounts

Not in a read-only Space, and not in the **No Space** group.

- A first column of `Checkbox`es, each labelled "Select {{domain}}". The
  header checkbox, labelled "Select the {{count}} accounts shown", is ticked
  when every row shown is ticked; ticking it ticks the rows shown, and
  unticking it clears them. It has no mixed state: `Checkbox` has no recipe
  for one.
- With at least one tick, a bar above the table: "{{count}} selected",
  **Select all {{total}} accounts** (when not all are ticked; {{total}} is the Brain's count of every account in the Space, C-2), **Clear selection**, and **Add to campaign** (`primary`, `sm`). The count is also in a polite live region. The ticks stay
  through **Show {{count}} more accounts** (reused) and clear when the Space
  changes.
- **Add to campaign** dialog: title "Add {{count}} accounts to a campaign".
  A **Campaign** `Select` with "New campaign" first, then the Space's
  campaigns by name; "New campaign" shows the **Name** field. **Add** (busy
  **Adding…**) and **Cancel**.
  - Over the limit: "A campaign holds at most 1,000 accounts. {{name}} has
    {{current}}; adding {{count}} makes {{total}}." **Add** stays disabled.
  - Done: the dialog closes, the ticks clear, focus returns to the header
    checkbox, and a toast says "Added {{added}} accounts to {{name}}." with
    "{{already}} were already in it." when some were, and **Open campaign**.
- **Remove account**, for an account in campaigns, adds "It's also removed
  from {{count}} campaigns." to the confirmation (C-3).

### Campaign page

- **Back** button "All campaigns" (`ghost`, `sm`), then the name as the
  page's `h2` (`section`), the account count, and the actions: **Run
  playbook** (`primary`, `sm`; disabled with no accounts) and a `ghost`
  icon-only menu, "Campaign actions", with **Rename** and **Delete
  campaign**. A read-only Space shows neither.
- **While a run goes**, **Run playbook** is replaced by **Pause** or
  **Resume** (`secondary`) and **Cancel run** (`secondary`, `tone="error"`).
- **Run summary**, for the latest run: "{{playbook}} · started {{time}} · {{model}}", where the model is the one of the last start or resume, the state ("Running.", "Waiting for a free run slot.",
  "Paused.", "Finished.", "Cancelled."), and eight counts in a description
  list: **Waiting**, **Researching**, **In Review**, **Approved**,
  **Rejected**, **Failed**, **Cancelled**, **No matching contact** (C-11).
  **In Review** is a button that opens Review filtered to the campaign.
  Counts refresh with the runs list (every 3 seconds while any run goes, 15
  seconds otherwise).
- **Paused after a restart** (C-8): an information `Alert`, "NorthGTM
  restarted, so this run is paused. Resume uses the model now selected:
  {{model}}." **Resume** with no model shows the reused no-model message.
- **Accounts table**, 100 rows at a time with **Show {{count}} more
  accounts** (reused): **Account** (button opening the account page),
  **State** (the eight above, or "Not run" for accounts added after the run), **Contact** (the contact the latest run used, as "{{name}} · {{title}}" or the name alone; empty for "Not run" and **No matching contact**),
  and a `ghost` icon-only remove button, "Remove {{domain}} from {{name}}".
  A failed row shows "Failed: {{reason}}" in full, wrapping, as meta text; it isn't truncated, since a tooltip on text can't be reached by keyboard.
- **Removing** needs no confirmation: nothing is deleted. "Removed {{domain}}
  from {{name}}." is announced and focus moves to the next row's remove
  button, or the heading after the last. A waiting account is dropped from
  the run; one being researched finishes (C-3).
- **Empty:** "No accounts in this campaign" / "Tick accounts on Accounts and
  choose Add to campaign." with **Open Accounts**.
- **Cancel run** confirms "Cancel this campaign run?" / "{{waiting}}
  accounts waiting won't run, and {{running}} runs in progress are
  cancelled. Drafts already in Review stay." with **Cancel run** and **Keep
  running**.
- **Delete campaign** confirms "Delete {{name}}?" / "The campaign and its
  list of {{count}} accounts are deleted. Accounts, runs and drafts stay."
  plus "Its run is cancelled." while one goes. Afterwards the list opens,
  "Campaign deleted." is announced and focus moves to **New campaign**.
- Pause, resume, cancel and run end are announced politely: "Campaign run
  paused.", "Campaign run resumed.", "Campaign run cancelled.", "Campaign
  run finished." Each account's run isn't announced here or on
  **Accounts**.

### Run playbook dialog

Title "Run a playbook on {{name}}".

- **Playbook** (reused) `Select`: **Account outreach** and **Outbound
  sequence** (C-4).
- **Accounts**, shown once the campaign has run: **All accounts** or **Only accounts without a draft from this campaign** (the default then), each with its count (C-16).
- **Who to write to** and **Offer** (reused), filled from the Space.
- **Title words**, required (empty entries between commas are ignored), hint "Separate words with commas. Each
  account's contact is its first HubSpot contact whose title has one of
  these words, tried in this order." (C-5).
- **Seniority** (reused), hint "Titles with VP, SVP, EVP or Vice President
  count as at least VP; Chief, CEO, CFO, CTO, COO, CMO, CRO, President,
  Founder or Co-founder as C-level." (C-15).
- **Preview**, asked from the Brain 300 ms after the title words change, counting a suppressed contact as no match: "{{matched}} of {{total}} accounts have a matching contact.",
  "{{unmatched}} will be listed as No matching contact." (C-6), and, with **All accounts**, "{{count}} were researched before; they get a new run." (C-16). Then
  "Starts {{count}} runs on {{model}}, {{slots}} at a time. With a cloud
  model, each run is paid like one you start yourself." (C-17).
- With no match, "No account has a matching contact. Try other title words."
  and the start button is disabled.
- The reused no-model and no-search messages, and "The campaign run didn't
  start: {{message}}".
- **Start {{count}} runs** (busy **Starting…**, reused) and **Cancel**.
  Afterwards focus moves to the run summary and "Campaign run started." is
  announced.

### Review

- A **Campaign** `Select` (`xs`) after the status filter: "All campaigns",
  then the Space's campaigns by name; deleted ones aren't offered (C-13).
- With a campaign chosen, items load for that campaign and status, 100 at a
  time, with **Show {{count}} more drafts**. Deciding a draft while paging doesn't skip or repeat another. The empty state says "No drafts
  from {{name}} here." with the reused body.
- Unfiltered, a status with 200 items ends with "Showing the newest 200.
  Choose a campaign to see all of its drafts." (C-12).
- A card from a campaign run adds "Campaign: {{name}}" to its meta line, or
  "Campaign deleted".
- The sidebar's pending count is unchanged: every pending item.

### Notifications

A run started by a campaign gives no toast or system notification of its
own. A campaign run gives one when it ends, "{{name}} finished. In Review: {{review}}. Failed: {{failed}}." (counts as values, so no plural forms are needed), and one per app start when it was paused by the restart, "{{name}} is paused because NorthGTM restarted.", each with **Open campaign**. As with run notices, these cover every Space, and **Open campaign** switches to the campaign's Space first. A campaign run that ended while NorthGTM was closed gives no notice; its page shows the result.

### To check in the test stage

Light and dark themes, 200% zoom, keyboard (focus after create, add,
remove, start, pause, cancel, delete and closing each dialog), German, a
read-only Space, a Space with 1,200 accounts and **Select all**, the
1,000-account limit, a campaign of only CSV accounts (no match), a paused
run after a restart, a failed account, Review filtered with more than 100
items, a deleted campaign in Review, and the notices.

### Review of the design (2026-12-16)

Checked against the code. Fixed above:

- **Contact** on the campaign page showed "None" for accounts not run yet,
  as if they had no contact; the contact is only chosen when a run starts.
  It now shows the contact the latest run used and stays empty otherwise.
- A truncated failure reason with a tooltip can't be read by keyboard; the
  reason now wraps in full.
- The finished notice put two counts in one sentence, which plural forms
  can't express in every language; the counts are now values.
- The paused notice had no rule for when it shows: once per app start. Run
  notices only count runs that end after the app starts, so a campaign that
  ended while NorthGTM was closed gives none; the page shows the result.
  **Open campaign** switches Space first, as run notices do.
- The model in the run summary is the one of the last start or resume,
  since **Resume** can use a different model (C-9).
- "Running: {{done}} of {{total}}" now says what it counts; the preview
  counts a suppressed contact as no match (C-5); the selection count is
  announced; deciding a draft while paging Review skips none.

Not a gap: a completed run always has a review item (the runner writes one
or fails the run), so the eight counts cover every account.

Owner answers (2026-12-16), now in C-2, C-16 and the design above:

1. **Select all** is resolved by the Brain and covers every account in the
   Space, including accounts researched only in runs older than the newest 200.
2. The run dialog chooses between **All accounts** and **Only accounts
   without a draft from this campaign**, so new, unmatched, failed and
   cancelled accounts can be run without running the rest again.

## 3. Architecture

Recorded in [ADR 0009: campaigns](../../architecture/0009-campaigns.md).

- **Library:** `northgtm_gtm/campaigns.py` with title-word parsing, contact
  matching (C-5) and seniority raised by title words (C-15).
- **Storage:** `gtm_campaigns`, `gtm_campaign_accounts`, `gtm_campaign_runs`
  (one running or paused per campaign) and `gtm_campaign_run_accounts`;
  `playbook_runs` gains `campaign_id` and `campaign_run_id`. Contacts are
  matched once, when a campaign run starts.
- **Queue:** in the Brain, under one lock; starts accounts through the same
  path as a run started by hand while the campaign has fewer than
  `max(1, cap - 1)` runs going; pumps after every run ends. The model and
  search settings are kept in memory only; after a restart a running
  campaign run is paused.
- **API:** a new campaigns router; cursor paging for campaign accounts and
  a campaign's review items; `RunRecord.campaign_id`,
  `AccountRecord.campaigns`.
- **App:** a Campaigns view and page, three dialogs, ticks on **Accounts**,
  the Review filter, and campaign notices instead of per-run ones.
- **Risks:** with a local model and 1 slot, 100 accounts can take up to
  about two days. **No new dependency.**
- **Build order:** library, Brain, app.

## 4. Implementation

Built 2026-12-16 on `claude/happy-hawking-in70cq`: library, Brain, then app.

- **Library** (55bcfb8): `northgtm_gtm/campaigns.py`, 24 tests.
- **Brain** (5402bc6): the four tables and two `playbook_runs` columns in
  `store.py`, `campaigns.py` (store and queue), `gtm_campaigns_controller.py`,
  `campaign_id` on runs and review items, `campaigns` on imported accounts;
  removing an account or undoing an import takes it out of its campaigns;
  deleting HubSpot contacts makes waiting accounts **No matching contact**.
  19 tests.
- **App** (a3c3a06): `campaigns.ts` (hooks and the notice tracker),
  `CampaignsView.tsx`, `CampaignPage.tsx`, `CampaignNameDialog.tsx`,
  `AddToCampaignDialog.tsx`, `CampaignRunDialog.tsx`; ticks on **Accounts**,
  the Review filter, the sidebar item and `campaign` in the address; strings
  in 11 languages. 24 tests.
- The campaign notices read the campaign runs on each answer of the shared
  runs poll instead of a timer of their own, so the window keeps one poll.
- The **Cancel run** confirmation is three sentences ("{{count}} accounts
  waiting won't run.", "{{count}} runs in progress are cancelled.", "Drafts
  already in Review stay."): one sentence with two counts can't take plural
  forms in every language.
- **Accounts** in the run dialog is a `Select` whose options carry their
  counts in brackets.
- Strings beyond the design copy: "Choose a Space to see its campaigns." (no
  Space), "This campaign was deleted." (a campaign page whose campaign is
  gone), "Couldn't load campaigns: {{message}}", "Loading campaigns", the
  accessible name "Open the {{count}} drafts in Review" for the **In Review**
  count, and the column names **State**, **Contact** and **Created**.

## 5. Test

Run 2026-12-17 in this container.

| Criterion                                                                                                                                                    | Result                           | Evidence                                                                                                                    |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Brain: every matched account starts, at most cap minus one at once, accounts without a match skipped, a failure doesn't stop the rest, pause, resume, cancel | Passed                           | `tests/app/gtm/test_campaigns.py`, 21 tests                                                                                 |
| Brain: paused after a restart with the queue kept and no key stored or returned                                                                              | Passed                           | `test_a_restart_pauses_the_run_and_no_key_is_stored`, `test_api_never_returns_the_model_key`; live, see below               |
| Library: contact matching by title words, seniority raised by title words                                                                                    | Passed                           | `libs/gtm/tests/test_campaigns.py`; libraries 281 passed, 1 skipped                                                         |
| In the app: create, add from **Accounts**, run, counts, **Review** filter; themes, 200% zoom, keyboard, German                                               | Passed                           | See below; app GTM 472 passed                                                                                               |
| Earlier phases' tests pass unchanged                                                                                                                         | Passed                           | Brain GTM and scripted end-to-end 371 passed, 2 skipped; one expectation in `test_accounts.py` gained the `campaigns` field |
| A campaign of at least 10 accounts with a local model on a real machine                                                                                      | **Open until the owner runs it** | Here the model is qwen2.5 3B on a CPU, about 7 tokens a second                                                              |

**In the desktop app**, with the HubSpot contacts from Phase 6's test and
Ollama serving qwen2.5 3B:

- An empty **Campaigns** view showed its empty state with focus on the
  heading. **New campaign** refused "live TEST" beside "Live test" with "live
  TEST is already a campaign in this Space."; after **Create** focus was on
  the campaign's heading.
- On **Accounts**, ticking two rows showed "2 selected" and **Select all 134
  accounts**; the **Add to campaign** dialog created "Live test", the toast
  said "Added 2 accounts to Live test." and focus returned to the header
  checkbox. Two more were added to the existing campaign.
- With title words "Sales" the run dialog said no account matched and
  offered **Start 0 runs**, disabled. With "Engineer, CFO" it said "2 of 4
  accounts have a matching contact.", "2 will be listed as No matching
  contact." and "Starts 2 runs on Ollama · qwen2.5-3b-t3:latest, 1 at a time."
  After **Start**, "Campaign run started." was announced, focus moved to the
  run summary, and the counts read Waiting 1, Researching 1, No matching
  contact 2. A run finished with both drafts in **In Review**.
- **Pause**, **Resume** and **Cancel run** were announced; the cancel
  confirmation said "1 account waiting won't run. 1 run in progress is
  cancelled. Drafts already in Review stay." A second run, with **All
  accounts**, said "2 were researched before; they get a new run."
- Restarting the app during a run: the page showed "NorthGTM restarted, so
  this run is paused. Resume uses the model now selected: Ollama ·
  qwen2.5-3b-t3:latest.", the account being researched showed "Failed:
  interrupted by a Brain restart", and after a reload the notice "Live test
  is paused because NorthGTM restarted." appeared with **Open campaign**.
  **Resume** went on with the waiting account; the model then returned an
  invalid brief, shown as "Failed: scout@4 returned output that is not a
  valid ResearchBrief: …", and the notice "Live test finished. In Review: 0.
  Failed: 2." appeared.
- With 1,200 more accounts imported by CSV (two files: the import takes
  1,000 rows), **Select all 1334 accounts** ticked them all. Adding them to
  "Live test" and to a new campaign each showed "A campaign holds at most
  1000 accounts. … adding 1330 makes 1334." with **Add** disabled, and the
  new campaign wasn't created.
- Removing an account announced it and moved focus to the next row's
  remove button. **Rename** and **Delete campaign** from **Campaign
  actions**, closed by **Save**, Escape or **Cancel**, returned focus to that
  button; deleting opened the list, announced "Campaign deleted." and
  focused **New campaign**.
- **Review**'s campaign filter listed "Live test", set `campaign` in the
  address and showed only its drafts, each with "Campaign: Live test". After
  the campaign was deleted, its drafts stayed with "Campaign deleted".
- Light and dark themes at 1440 × 900 and at 720 × 450 (200% zoom) on the
  list, the campaign page, the run dialog, the selection bar, the add dialog
  and **Review**: no sideways scrolling of the page and no page errors.
  German strings fit. By keyboard: Tab reaches each campaign, Enter opens it,
  Tab goes **All campaigns**, **Run playbook**, **Campaign actions**, the
  first account; Escape in the run dialog returns focus to **Run playbook**.

Testing found 6 issues in the app, each fixed with a test that fails
without the fix where jsdom can show it:

1. After **Pause** or **Resume** focus fell to the page: Chromium drops focus
   from a button that becomes disabled (924898b).
2. After **Start** or **Cancel run** focus fell to the page: the button that
   opened the dialog is gone once the run starts or ends (924898b).
3. **Rename** and **Delete campaign** returned focus to the page: they opened
   while focus was still in the closing menu (3d84b20).
4. "Campaign deleted." was in the design but never announced (3d84b20).
5. At 200% zoom the campaign page's accounts table shrank to a one-row
   scroll box (9396a92).
6. Opening a campaign from the list puts focus on the **Campaigns** heading,
   as other GTM views do; the design asks for the campaign heading only
   after **Create**. Not changed.

Not checked live: a read-only Space (unit tests only; making the test Space
read-only would need archiving it); **Review** with more than 100 drafts of
one campaign (unit test of **Show {{count}} more drafts** and a Brain test of
cursor paging); two campaigns at once (Brain test); a screen reader; real
200% zoom; the full Brain and app suites (about 13 minutes and longer).

## 6. Review

Code review of the Brain queue and API (5402bc6..9396a92), 2026-12-17.
Fixed in fa6b073, each with a test that fails without the fix:

1. Two campaign runs each took cap minus one slots, so together they filled
   the default cap of 2 and research by hand was refused (C-8). The limit
   now covers all campaign runs; ADR 0009 says so.
2. A pump between storing a started or resumed campaign run and holding its
   settings paused it as if NorthGTM had restarted. Both now happen under
   the queue's lock.
3. A start or resume request refused by validation logged and returned each
   field's input, which includes the model API key. Validation errors now
   leave out `input` and `ctx`, for every endpoint.

Not changed: counts aren't number-formatted ("at most 1000 accounts"), as
everywhere in the app (review log, Phase 6). An account interrupted by a
restart is failed, not retried, as ADR 0009 says; a later run with **Only
accounts without a draft from this campaign** includes it.

Checked after the fixes: libraries 281 passed, 1 skipped; Brain GTM,
scripted end-to-end and exception-handler tests 371 passed, 2 skipped; app
GTM 472 passed; type check; ESLint on the changed files; Ruff on `app/gtm`,
`app/exception` and the GTM tests; import boundaries in libraries and Brain;
contract schemas; translation parity; design tokens; app import boundaries;
Prettier and markdownlint on the docs.

**UI handoff.** Reused: `Button`, `Checkbox`, `Dialog`, `ConfirmModal`,
`DropdownMenu`, `Select`, `Input`, `Alert`, `Table`, `Skeleton`, `DsText`,
`DsIcon`, `HomeHubEmptyState` and `sonner` toasts. Existing tokens and
component axes only; no new tokens or registered exceptions.
