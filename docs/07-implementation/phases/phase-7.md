# Phase 7 plan: campaigns

Status: Requirements written and reviewed 2026-12-16; owner questions answered; waiting for owner approval · Updated: 2026-12-16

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

| ID   | Requirement                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Source               |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| C-1  | A campaign has a name (1 to 100 characters, unique in its Space) and belongs to one Space. It can be created, renamed and deleted. "Campaign" never names a Space.                                                                                                                                                                                                                                                                                                                                                                                                                                         | Decision 4           |
| C-2  | On **Accounts**, a person ticks accounts and adds them to a new or existing campaign. Any account in the Space can be added: imported by CSV, from HubSpot, or researched. An account is in a campaign at most once and can be in several campaigns. A campaign holds at most 1,000 accounts, the CSV import's limit. **Select all** ticks every account in the Space, not only the 100 the list shows.                                                                                                                                                                                                    | Owner                |
| C-3  | A campaign page lists its accounts and lets a person remove them. Removing an account from a campaign doesn't remove the account. Removing an account from the Space removes it from every campaign; if it was waiting in a campaign run, it isn't run. Removing a waiting account from the campaign drops it from the run too.                                                                                                                                                                                                                                                                            | Owner, C-2           |
| C-4  | **Run playbook** on a campaign offers **Account outreach** and **Outbound sequence**, the playbooks that are about one account. **Competitive battlecard** and **Launch kit** aren't offered. **Who to write to** and **Offer** start from the Space's settings and apply to every account in the run.                                                                                                                                                                                                                                                                                                     | Owner, Phase 4       |
| C-5  | The person gives one or more title words (for example `RevOps, Sales`). For each account, the contact is the first of its stored HubSpot contacts whose job title contains one of the words, ignoring case, trying the words in the order given, then contacts with an email before those without, then by name. A contact whose email is on the Space's suppression list is passed over. At least one title word is needed. The contact's name, title and email fill the run's contact.                                                                                                                   | Owner, Phase 6       |
| C-6  | An account with no matching contact, including every account with no stored contacts (any account imported only by CSV), isn't run and is listed as **No matching contact**, so the person can research it by hand. Before the run starts, the dialog says how many accounts have a matching contact and how many don't.                                                                                                                                                                                                                                                                                   | Owner                |
| C-7  | Every account in a campaign run gets its own run and review item, as if started by hand. The draft checks and approval are unchanged: nothing in a campaign is approved, saved or sent without a person.                                                                                                                                                                                                                                                                                                                                                                                                   | US-36, standing      |
| C-8  | The Brain keeps a queue per campaign run and starts the next account when a run slot frees. A campaign uses at most the run cap minus one slot (1 of the default 2), but at least 1, so a person can start research by hand while it runs; runs started by hand share the cap as today. The queue is stored. The model and search settings, API key included, are held in the Brain's memory only, from when the run starts or resumes. After NorthGTM restarts, a campaign run with accounts waiting is paused with "Paused: NorthGTM restarted.", and a run in progress then is marked failed, as today. | Owner                |
| C-9  | A person can pause a campaign run (no new account starts; runs in progress finish), resume it with the model and search now selected in the app, or cancel it (accounts still waiting are dropped; runs in progress are cancelled). Only one run of a campaign goes at a time.                                                                                                                                                                                                                                                                                                                             | Owner                |
| C-10 | One account's failure doesn't stop the others. A run that fails, times out or is cancelled counts as failed or cancelled for that account, and the queue goes on.                                                                                                                                                                                                                                                                                                                                                                                                                                          | US-36                |
| C-11 | The campaign page shows, for the latest run of the campaign: waiting, researching, in Review, approved, rejected, failed, cancelled and no matching contact, each as a number, and each account's state on its row, 100 rows at a time. The Brain counts them over all the campaign's runs, with no 200-run limit.                                                                                                                                                                                                                                                                                         | US-36                |
| C-12 | **Review** can be filtered by campaign: only items from runs started for that campaign, read from the Brain for that campaign with no 200-item limit, 100 at a time. Runs and review items record the campaign they were started for; a run started by hand records none. **Accounts** and unfiltered **Review** keep their 200 limits (the roadmap's server-side query item); the guides say so.                                                                                                                                                                                                          | US-36, Owner         |
| C-13 | Deleting a campaign cancels its run if one goes, and removes the campaign and its account list. Runs, drafts and decisions stay; their campaign shows as deleted and the Review filter no longer offers it.                                                                                                                                                                                                                                                                                                                                                                                                | C-1                  |
| C-14 | Campaigns are in the desktop app only, like the rest of GTM. In a read-only Space they can be viewed but not created, changed or run.                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Standing             |
| C-15 | The person picks one seniority for every matched contact when starting the run (**Individual contributor**, **Manager**, **Director**, **VP** or **C-level**). A contact whose title contains VP, SVP, EVP or Vice President is treated as at least **VP**, and one whose title contains Chief, CEO, CFO, CTO, COO, CMO, CRO, President (not Vice President), Founder or Co-founder as **C-level**; words match whole, ignoring case. The title words only raise seniority, so a campaign can't pass **Recipient not human-owned** for a contact a person must write to.                                   | Owner, Phase 1 check |
| C-16 | A campaign run includes accounts that already have a completed run in the Space; each gets a new run. The start dialog says how many of the accounts were researched before.                                                                                                                                                                                                                                                                                                                                                                                                                               | Owner                |
| C-17 | The start dialog names the model the runs will use and how many runs will start. Each run uses the model as a run started by hand does, so a cloud model is paid per run.                                                                                                                                                                                                                                                                                                                                                                                                                                  | Review               |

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
- Accounts already researched run again (C-16).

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
